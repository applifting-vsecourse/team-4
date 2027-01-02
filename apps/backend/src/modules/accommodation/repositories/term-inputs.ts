import { Prisma } from '@/generated/prisma/client';

/** Automatic mode: a term is evaluated this long after its last change (spec v4 §5). */
export const DEBOUNCE_SECONDS = 10;

/**
 * Records that the inputs of terms changed (S3-01, spec v4 §5): a
 * registration or its change in the term, a room and its beds. Their version
 * goes up, which makes their proposals stale. In the automatic mode each
 * evaluation becomes due 10 s after the last change; an evaluation the
 * organizer asked for keeps its time. Call it in the transaction that makes
 * the change, so the version moves with it. Without `termIds`, every term of
 * the event.
 *
 * The terms are key-share locked in id order first: the state row's foreign
 * key takes that lock anyway, and taking it before the state row keeps the
 * order every writer uses (term, then state), so a first insert cannot
 * deadlock with a transaction that holds the term `FOR UPDATE`.
 */
export async function termInputsChanged(
  tx: Prisma.TransactionClient,
  eventId: string,
  termIds?: readonly string[],
): Promise<void> {
  if (termIds?.length === 0) return;
  await tx.$queryRaw`
    SELECT "id" FROM "event_term"
    WHERE "eventId" = ${eventId}::uuid
      AND (${termIds ?? null}::uuid[] IS NULL OR "id" = ANY(${termIds ?? null}::uuid[]))
    ORDER BY "id" FOR KEY SHARE`;
  await tx.$executeRaw`
    INSERT INTO "accommodation_term_state" ("termId", "eventId", "inputVersion", "dueAt")
    SELECT t."id", t."eventId", 1,
           CASE WHEN e."accommodationEvaluationMode" = 'automatic'
                THEN now() + make_interval(secs => ${DEBOUNCE_SECONDS}) END
    FROM "event_term" t JOIN "event" e ON e."id" = t."eventId"
    WHERE t."eventId" = ${eventId}::uuid
      AND (${termIds ?? null}::uuid[] IS NULL OR t."id" = ANY(${termIds ?? null}::uuid[]))
    ORDER BY t."id"
    ON CONFLICT ("termId") DO UPDATE SET
      "inputVersion" = "accommodation_term_state"."inputVersion" + 1,
      "dueAt" = CASE
        WHEN "accommodation_term_state"."requestedById" IS NOT NULL
          OR EXCLUDED."dueAt" IS NULL THEN "accommodation_term_state"."dueAt"
        ELSE EXCLUDED."dueAt" END`;
}

/**
 * Records that the layout inputs of terms changed (phase 2, spec §7.1): what
 * a room proposal depends on, e.g. rooms and their beds, a confirmation, the
 * answer or determination of a confirmed participant. Their layout version
 * goes up, which makes their room proposals stale; with automatic proposals
 * on, each becomes due 10 s after the last change, while one the organizer
 * asked for keeps its time. Same transaction and lock order as
 * `termInputsChanged`. Without `termIds`, every term of the event.
 */
export async function termLayoutChanged(
  tx: Prisma.TransactionClient,
  eventId: string,
  termIds?: readonly string[],
): Promise<void> {
  if (termIds?.length === 0) return;
  await tx.$queryRaw`
    SELECT "id" FROM "event_term"
    WHERE "eventId" = ${eventId}::uuid
      AND (${termIds ?? null}::uuid[] IS NULL OR "id" = ANY(${termIds ?? null}::uuid[]))
    ORDER BY "id" FOR KEY SHARE`;
  await tx.$executeRaw`
    INSERT INTO "accommodation_term_state" ("termId", "eventId", "layoutVersion", "proposalDueAt")
    SELECT t."id", t."eventId", 1,
           CASE WHEN e."isRoomProposalAutomatic"
                THEN now() + make_interval(secs => ${DEBOUNCE_SECONDS}) END
    FROM "event_term" t JOIN "event" e ON e."id" = t."eventId"
    WHERE t."eventId" = ${eventId}::uuid
      AND (${termIds ?? null}::uuid[] IS NULL OR t."id" = ANY(${termIds ?? null}::uuid[]))
    ORDER BY t."id"
    ON CONFLICT ("termId") DO UPDATE SET
      "layoutVersion" = "accommodation_term_state"."layoutVersion" + 1,
      "proposalDueAt" = CASE
        WHEN "accommodation_term_state"."proposalRequestedById" IS NOT NULL
          OR EXCLUDED."proposalDueAt" IS NULL THEN "accommodation_term_state"."proposalDueAt"
        ELSE EXCLUDED."proposalDueAt" END`;
}

/**
 * Makes the automatic room proposals due that the organization missed in Free,
 * where a due one is dropped: of terms that changed since their last proposal
 * or have none. An applied proposal stands until the term changes. Call it in
 * the transaction that starts Premium: the worker skips the locked state rows,
 * so it takes them only once Premium is there to be seen.
 */
export async function scheduleMissedProposals(
  tx: Prisma.TransactionClient,
  organizationId: string,
): Promise<void> {
  await tx.$executeRaw`
    WITH missed AS (
      SELECT s."termId" FROM "accommodation_term_state" s
      JOIN "event" e ON e."id" = s."eventId"
      WHERE e."organizationId" = ${organizationId}::uuid
        AND e."isRoomProposalAutomatic"
        AND s."layoutVersion" > 0
        AND NOT EXISTS (
          SELECT 1 FROM "accommodation_room_proposal" p
          WHERE p."termId" = s."termId" AND p."layoutVersion" = s."layoutVersion")
        AND NOT EXISTS (
          SELECT 1 FROM "accommodation_proposal_application" a
          WHERE a."termId" = s."termId" AND a."layoutVersion" = s."layoutVersion")
      ORDER BY s."termId"
      FOR UPDATE OF s
    )
    UPDATE "accommodation_term_state" s
    SET "proposalDueAt" = COALESCE(s."proposalDueAt", now())
    FROM missed WHERE s."termId" = missed."termId"`;
}

/** The terms among `termIds` in which the registration is confirmed now. */
export async function confirmedTermsOf(
  tx: Prisma.TransactionClient,
  registrationId: string,
  termIds?: readonly string[],
): Promise<string[]> {
  const rows = await tx.registrationTerm.findMany({
    where: {
      registrationId,
      status: 'confirmed',
      ...(termIds ? { termId: { in: [...termIds] } } : {}),
    },
    select: { termId: true },
  });
  return rows.map((row) => row.termId);
}
