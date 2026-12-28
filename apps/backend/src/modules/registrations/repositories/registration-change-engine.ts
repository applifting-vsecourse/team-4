import { Prisma } from '@/generated/prisma/client';
import { GENDER_ATTRIBUTE } from '@/modules/accommodation/domain/attributes';
import { lockedRules } from '@/modules/accommodation/repositories/accommodation-rules.repository';
import { answerChanged } from '@/modules/accommodation/repositories/determination-lapse';
import {
  confirmedTermsOf,
  termInputsChanged,
  termLayoutChanged,
} from '@/modules/accommodation/repositories/term-inputs';
import {
  changedFields,
  ChangeMode,
  ChangePlan,
  ChangeProposal,
  EventTermInfo,
  InvalidChangeError,
  planChange,
} from '@/modules/registrations/domain/registration-change';
import {
  ChangeRow,
  changeSelect,
  Db,
  healthOnly,
  RegistrationChangeModel,
  Snapshot,
  snapshotSelect,
  storedProposal,
  storedSummary,
  subjectOf,
  termInfoSelect,
  toModel,
  toTermInfo,
} from '@/modules/registrations/repositories/registration-change-records';

// The database steps every flow of a registration change shares. Each takes
// the caller's transaction; the caller locks the registration first, then
// the questions and the terms in id order (§3.6, §3.13).

/**
 * A change of answers holds the questions as they are until it commits: the
 * lock that saving the questions takes (#485). Taken right after the
 * registration and before the terms, the order the rule saves use too.
 */
export async function lockQuestions(
  tx: Db,
  eventId: string,
  proposal: ChangeProposal,
): Promise<void> {
  if (proposal.answers?.length) await lockedRules(tx, eventId);
}

/** A registration's changes, newest first; null for one not in `where`. */
export async function changesOf(
  db: Db,
  where: Prisma.RegistrationWhereInput,
): Promise<RegistrationChangeModel[] | null> {
  const registration = await db.registration.findFirst({
    where,
    select: { id: true },
  });
  if (!registration) return null;
  const rows = await db.registrationChange.findMany({
    where: { registrationId: registration.id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: changeSelect,
  });
  return Promise.all(rows.map((row) => withLivePlan(db, row)));
}

/** A waiting request is worked out against today's prices. */
export async function withLivePlan(
  db: Db,
  row: ChangeRow,
): Promise<RegistrationChangeModel> {
  if (row.status !== 'pending') return toModel(row);
  const snapshot = await db.registration.findUniqueOrThrow({
    where: { id: row.registrationId },
    select: snapshotSelect,
  });
  try {
    const plan = await planOf(
      db,
      snapshot,
      row.proposal as unknown as ChangeProposal,
      new Date(),
      'request',
    );
    return toModel(row, plan);
  } catch (error) {
    if (error instanceof InvalidChangeError) return toModel(row);
    throw error;
  }
}

export async function hasPending(
  db: Db,
  registrationId: string,
): Promise<boolean> {
  const pending = await db.registrationChange.count({
    where: { registrationId, status: 'pending' },
  });
  return pending > 0;
}

/**
 * Saves the health note of a change at once and records it with its kind
 * only, never the text (#561). A waiting request made on the registration
 * as it was moves on to the new version: it never holds health, so the
 * note cannot be undone by approving it, and its approval stays possible.
 * A form opened before still finds the registration changed.
 */
export async function saveHealth(
  tx: Db,
  snapshot: Snapshot,
  plan: ChangePlan,
  now: Date,
  authorId: string | null,
): Promise<RegistrationChangeModel> {
  await tx.registration.update({
    where: { id: snapshot.id },
    data: { health: plan.health as string, version: { increment: 1 } },
  });
  await tx.$executeRaw`
    UPDATE "registration_change"
    SET "proposal" = jsonb_set("proposal", '{baseVersion}', to_jsonb(${snapshot.version + 1}::int))
    WHERE "registrationId" = ${snapshot.id}::uuid
      AND "status" = 'pending'
      AND ("proposal"->>'baseVersion')::int = ${snapshot.version}`;
  const row = await tx.registrationChange.create({
    data: {
      registrationId: snapshot.id,
      eventId: snapshot.eventId,
      status: 'applied',
      decidedAt: now,
      authorId,
      proposal: storedProposal(
        { moves: [], cancelledTermIds: [] },
        snapshot.version,
      ),
      summary: storedSummary(healthOnly(plan)),
    },
    select: changeSelect,
  });
  return toModel(row);
}

/** Terms the change reads or writes, in id order. */
export async function lockTerms(
  tx: Db,
  snapshot: Snapshot,
  proposal: ChangeProposal,
): Promise<void> {
  const ids = [
    ...new Set([
      ...snapshot.terms.map((term) => term.termId),
      ...proposal.moves.map((move) => move.toTermId),
      ...(proposal.addedTermIds ?? []),
    ]),
  ];
  await tx.$queryRaw`
    SELECT "id" FROM "event_term"
    WHERE "eventId" = ${snapshot.eventId}::uuid
      AND "id" = ANY(${ids}::uuid[])
    ORDER BY "id" FOR UPDATE`;
}

export async function planOf(
  db: Db,
  snapshot: Snapshot,
  proposal: ChangeProposal,
  now: Date,
  mode: ChangeMode = 'participant',
): Promise<ChangePlan> {
  const targets = await db.eventTerm.findMany({
    where: {
      eventId: snapshot.eventId,
      id: {
        in: [
          ...proposal.moves.map((move) => move.toTermId),
          ...(proposal.addedTermIds ?? []),
        ],
      },
    },
    select: termInfoSelect,
  });
  const eventTerms = new Map<string, EventTermInfo>(
    targets.map((term) => [term.id, toTermInfo(term)]),
  );
  return planChange(
    subjectOf(snapshot),
    proposal,
    eventTerms,
    snapshot.event.changeApprovalDays,
    now,
    mode,
  );
}

export async function applyChange(
  tx: Db,
  snapshot: Snapshot,
  plan: ChangePlan,
  now: Date,
): Promise<void> {
  let hasDroppedRoom = false;
  for (const row of plan.summary.terms) {
    if (row.original === row.proposed || row.proposed === null) continue;
    if (row.original === 'confirmed') {
      // Leaving the confirmed participation gives up the room too (F14-2):
      // a later confirmation must not bring back an unchecked placement.
      const dropped = await tx.roomPlacement.deleteMany({
        where: { registrationId: snapshot.id, termId: row.termId },
      });
      if (dropped.count > 0) hasDroppedRoom = true;
    }
    if (row.proposed === 'cancelled') {
      await tx.registrationTerm.update({
        where: {
          registrationId_termId: {
            registrationId: snapshot.id,
            termId: row.termId,
          },
        },
        data: { status: 'cancelled', decidedAt: now },
      });
    } else {
      // New interest in the term (added, moved to or re-added) waits from
      // now, behind everyone already queued there; a term that stays
      // selected keeps its moment (F10-1).
      const isNewInterest =
        row.original === null || row.original === 'cancelled';
      const data = {
        status: row.proposed,
        priceMinor: row.priceMinor,
        decidedAt: now,
        ...(isNewInterest ? { queuedAt: now } : {}),
      };
      if (isNewInterest) await leaveStoredOrder(tx, row.termId, snapshot.id);
      await tx.registrationTerm.upsert({
        where: {
          registrationId_termId: {
            registrationId: snapshot.id,
            termId: row.termId,
          },
        },
        create: {
          registrationId: snapshot.id,
          eventId: snapshot.eventId,
          termId: row.termId,
          ...data,
          queuedAt: now,
        },
        update: data,
      });
    }
  }
  // A change never confirms a term (S3-01), so nothing new becomes due.
  const fields = changedFields(plan.summary);
  await tx.registration.update({
    where: { id: snapshot.id },
    data: {
      ...fields,
      ...(plan.health === null ? {} : { health: plan.health }),
      version: { increment: 1 },
    },
  });
  if (fields.gender !== undefined)
    await answerChanged(tx, snapshot.id, GENDER_ATTRIBUTE);
  // The answers to the event's questions (#485), and the determinations
  // made on the answers that changed.
  const answerChanges = plan.summary.answers ?? [];
  for (const change of answerChanges) {
    if (change.proposed)
      await tx.registrationAnswer.upsert({
        where: {
          registrationId_questionId: {
            registrationId: snapshot.id,
            questionId: change.questionId,
          },
        },
        create: {
          registrationId: snapshot.id,
          eventId: snapshot.eventId,
          questionId: change.questionId,
          optionId: change.proposed.optionId,
        },
        update: { optionId: change.proposed.optionId, answeredAt: now },
      });
    else
      await tx.registrationAnswer.deleteMany({
        where: { registrationId: snapshot.id, questionId: change.questionId },
      });
    await answerChanged(tx, snapshot.id, change.questionId);
  }
  // Only an answer the accommodation rules read is an input of a proposal.
  const rules = snapshot.event.accommodationRules;
  const changesRuledAnswer = answerChanges.some(
    (change) =>
      change.questionId === rules?.hardAttribute ||
      (rules?.softAttributes ?? []).includes(change.questionId),
  );
  // The participation or the answer changed in every term it touched.
  await termInputsChanged(tx, snapshot.eventId, [
    ...new Set([
      ...snapshot.terms.map((term) => term.termId),
      ...plan.summary.terms.map((term) => term.termId),
    ]),
  ]);
  // Room proposals change where a confirmed participation came or went, and
  // with a new answer wherever the person is confirmed (spec §7.1).
  const layout = plan.summary.terms
    .filter(
      (row) =>
        row.proposed !== null &&
        row.original !== row.proposed &&
        (row.original === 'confirmed' || row.proposed === 'confirmed'),
    )
    .map((row) => row.termId);
  // A dropped room is a placement in another term of the person (§7.1).
  if (fields.gender !== undefined || hasDroppedRoom || changesRuledAnswer) {
    layout.push(...(await confirmedTermsOf(tx, snapshot.id)));
  }
  await termLayoutChanged(tx, snapshot.eventId, [...new Set(layout)]);
}

/**
 * A person re-added to a term does not get back a manual position (F39-1)
 * from before they left it: they queue again by their new moment (F10-1).
 */
async function leaveStoredOrder(
  tx: Db,
  termId: string,
  registrationId: string,
): Promise<void> {
  await tx.$executeRaw`
    UPDATE "accommodation_term_order"
    SET "registrationIds" = array_remove("registrationIds", ${registrationId}::uuid),
        "updatedAt" = now()
    WHERE "termId" = ${termId}::uuid
      AND ${registrationId}::uuid = ANY("registrationIds")`;
}
