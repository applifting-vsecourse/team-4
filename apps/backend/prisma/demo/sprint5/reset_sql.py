"""Generate a destructive reset limited to the four deterministic demo event IDs."""


def build_reset_sql(database, user, orgs, events, statements, photos, quote):
    org_ids = ",".join(quote(o["id"]) + "::uuid" for o in orgs)
    event_ids = ",".join(quote(e["id"]) + "::uuid" for e in events)
    mapping = ",".join(
        "(" + quote(e["id"]) + "::uuid," + quote(e["organizationId"]) + "::uuid)"
        for e in events
    )
    # These are precisely the guards used by the existing Sprint 4 reset. DDL
    # takes exclusive table locks, so no other writer can use a disabled guard.
    # Both the DDL and all data writes roll back together on any failure.
    immutable = [
        ("accommodation_proposal_application", "accommodation_proposal_application_immutable"),
        ("accommodation_room_proposal", "accommodation_room_proposal_immutable"),
        ("accommodation_run", "accommodation_run_immutable"),
        ("accommodation_intervention", "accommodation_intervention_immutable"),
        ("accommodation_decision", "accommodation_decision_immutable"),
    ]
    guards = ",".join(quote(t) for _, t in immutable)
    disable = "\n".join(f'ALTER TABLE public.{t} DISABLE TRIGGER {g};' for t, g in immutable)
    enable = "\n".join(f'ALTER TABLE public.{t} ENABLE TRIGGER {g};' for t, g in immutable)
    remove_immutable = "\n".join(
        f'DELETE FROM public.{t} WHERE "eventId" = ANY(v_events);'
        for t, _ in immutable
    )
    baseline = []
    for statement in statements:
        if statement.startswith('INSERT INTO "organization" '):
            statement = statement.removesuffix(";") + (
                ' ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, '
                '"updatedAt"=EXCLUDED."updatedAt";'
            )
        elif statement.startswith('INSERT INTO "organization_member" '):
            statement = statement.removesuffix(";") + (
                ' ON CONFLICT ("organizationId","userId") DO UPDATE SET role=EXCLUDED.role;'
            )
        baseline.append(statement)

    return f'''-- DESTRUCTIVE Sprint Review 5 reset: only the four manifest event IDs.
-- Restores fixture data AND photos in one atomic statement. Keeps every account,
-- credential, session, participant profile, other event and organization member.
-- Stop using these demo events while resetting. Export their data first on stage.
DO $sr5reset$
DECLARE
  v_owner text;
  v_events uuid[] := ARRAY[{event_ids}];
  v_orgs uuid[] := ARRAY[{org_ids}];
  v_regs uuid[];
  v_payments uuid[];
BEGIN
  IF current_database() <> {quote(database)} OR current_user <> {quote(user)} THEN
    RAISE EXCEPTION 'Wrong database or role; no changes';
  END IF;
  PERFORM set_config('search_path', 'public,pg_catalog', true);
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM pg_advisory_xact_lock(hashtextextended('akcio-sprint-review-5-2026',0));
  SELECT id INTO STRICT v_owner FROM public."user"
    WHERE lower(btrim(email))='team4vse@seznam.cz';
  IF NOT EXISTS (SELECT 1 FROM public.account WHERE "userId"=v_owner
      AND "providerId"='credential' AND password IS NOT NULL) THEN
    RAISE EXCEPTION 'Organizer must have standard password login; no changes';
  END IF;

  -- Also prevent workers from starting jobs while their fixtures are replaced.
  LOCK TABLE public.organization, public.event, public.registration,
    public.registration_term, public.payment, public.bank_transaction,
    public.bank_movement_credit, public.bank_movement_conflict,
    public.email_delivery, public.participant_notification_state,
    public.accommodation_term_state IN SHARE ROW EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM public.organization WHERE id=ANY(v_orgs)
      AND "ownerId"<>v_owner) OR EXISTS (
    SELECT 1 FROM public.event e JOIN (VALUES {mapping}) AS expected(id,org)
      ON e.id=expected.id WHERE e."organizationId"<>expected.org
  ) THEN
    RAISE EXCEPTION 'Sprint 5 ownership or event identity mismatch; no changes';
  END IF;
  IF EXISTS (SELECT 1 FROM public.accommodation_term_state WHERE "eventId"=ANY(v_events)
      AND ("runningRunId" IS NOT NULL OR "proposalRunningId" IS NOT NULL)) THEN
    RAISE EXCEPTION 'Demo accommodation work is running; retry after it finishes';
  END IF;
  SELECT coalesce(array_agg(id), '{{}}'::uuid[]) INTO v_regs
    FROM public.registration WHERE "eventId"=ANY(v_events);
  SELECT coalesce(array_agg(id), '{{}}'::uuid[]) INTO v_payments
    FROM public.payment WHERE "registrationId"=ANY(v_regs);
  IF EXISTS (SELECT 1 FROM public.email_delivery WHERE "registrationId"=ANY(v_regs)
      AND status='sending') THEN
    RAISE EXCEPTION 'Demo email is being sent; retry after it finishes';
  END IF;
  IF EXISTS (SELECT 1 FROM public.bank_movement_conflict
      WHERE ("paymentId"=ANY(v_payments)) <> ("creditPaymentId"=ANY(v_payments)))
    OR EXISTS (SELECT 1 FROM public.payment p JOIN public.bank_transaction b
      ON p."bankTransactionId"=b.id WHERE b."eventId"=ANY(v_events)
      AND NOT (p.id=ANY(v_payments))) THEN
    RAISE EXCEPTION 'Demo banking data references another event; no changes';
  END IF;
  IF (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal
      AND tgrelid IN (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public') AND tgname IN ({guards}) AND tgenabled='O')<>5 THEN
    RAISE EXCEPTION 'Expected enabled immutable guards; no changes';
  END IF;

  {disable}
  {remove_immutable}
  {enable}

  -- Notification source IDs have no foreign key. Remove only sources belonging
  -- to the registrations being reset; unrelated notifications stay untouched.
  DELETE FROM public.participant_notification_state WHERE "sourceId" IN (
    SELECT id FROM public.payment WHERE id=ANY(v_payments)
    UNION ALL SELECT id FROM public.registration_change WHERE "registrationId"=ANY(v_regs)
    UNION ALL SELECT id FROM public.registration_result_event WHERE "registrationId"=ANY(v_regs)
  );
  DELETE FROM public.registration_result_event WHERE "eventId"=ANY(v_events);
  DELETE FROM public.email_delivery WHERE "registrationId"=ANY(v_regs);
  DELETE FROM public.bank_movement_conflict
    WHERE "paymentId"=ANY(v_payments) AND "creditPaymentId"=ANY(v_payments);
  DELETE FROM public.bank_movement_credit WHERE "paymentId"=ANY(v_payments);
  DELETE FROM public.payment WHERE id=ANY(v_payments);
  DELETE FROM public.bank_transaction WHERE "eventId"=ANY(v_events);
  DELETE FROM public.accommodation_manual_value WHERE "eventId"=ANY(v_events);
  DELETE FROM public.accommodation_rules WHERE "eventId"=ANY(v_events);
  DELETE FROM public.registration_change WHERE "registrationId"=ANY(v_regs);
  DELETE FROM public.registration_term WHERE "eventId"=ANY(v_events);
  DELETE FROM public.registration WHERE id=ANY(v_regs);
  DELETE FROM public.programme_item WHERE "eventId"=ANY(v_events);
  DELETE FROM public.room WHERE "eventId"=ANY(v_events);
  DELETE FROM public.event_photo WHERE "eventId"=ANY(v_events);
  DELETE FROM public.event_term WHERE "eventId"=ANY(v_events);
  DELETE FROM public.event WHERE id=ANY(v_events);

  {chr(10).join(baseline)}
  {chr(10).join(photos)}
  RAISE NOTICE 'Sprint 5 reset: 4 events, 43 registrations and 12 photos restored; accounts preserved.';
END $sr5reset$;
'''
