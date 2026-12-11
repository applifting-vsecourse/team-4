import { z } from "zod"

// The term evaluation API (Přihlášky → Vyhodnocení, Nastavení →
// Automatizace). Answers and values of the hard attribute are the API's codes:
// gender's `female`, or the option id of a question; their labels come with the
// event's attributes (`eventAttributeSchema`).

export const evaluationModeSchema = z.enum(["automatic", "manual"])
export type EvaluationMode = z.infer<typeof evaluationModeSchema>

export const evaluationModeResponseSchema = z.object({ mode: evaluationModeSchema })

/** A categorical question of the event: gender or one of its own, with labels. */
export const eventAttributeSchema = z.object({
  /** `gender`, or the id of a question. */
  attribute: z.string(),
  label: z.string(),
  /** Every answer, in form order. */
  values: z.array(z.object({ value: z.string(), label: z.string() })),
  /** The answers that decide no room when it is first chosen as the hard attribute. */
  defaultNonDeterminingValues: z.array(z.string()),
  /** The answers offered as neutral when it is first added as a soft preference. */
  defaultNeutralValues: z.array(z.string()),
})
export type EventAttribute = z.infer<typeof eventAttributeSchema>

/** None or one hard attribute of the event. */
export const hardAttributeSettingSchema = z.object({
  /** The question that splits rooms, e.g. `gender`; null when none does. */
  hardAttribute: z.string().nullable(),
  /** Its answers that decide no room; empty without a hard attribute. */
  nonDeterminingValues: z.array(z.string()),
  /** Every categorical question of the event, gender first. */
  options: z.array(eventAttributeSchema),
})
export type HardAttributeSetting = z.infer<typeof hardAttributeSettingSchema>

export const evaluationStatusSchema = z.enum([
  "none",
  "running",
  "current",
  "stale",
  "failed",
  "timeout",
  "infeasible",
])

const reasonSchema = z.enum(["A", "B", "C", "N", "R"])
const resultSchema = z.enum(["suitable", "unsuitable", "manual"])

export const hardAttributeSchema = z.object({
  attribute: z.string(),
  nonDeterminingValues: z.array(z.string()),
  determiningValues: z.array(z.string()),
})

export const termEvaluationSchema = z.object({
  mode: evaluationModeSchema,
  term: z.object({
    id: z.string().uuid(),
    label: z.string(),
    startDate: z.string(),
    endDate: z.string(),
  }),
  hardAttribute: hardAttributeSchema.nullable(),
  hasRooms: z.boolean(),
  status: evaluationStatusSchema,
  inputVersion: z.number().int(),
  scheduledAt: z.string().nullable(),
  proposalRun: z
    .object({ id: z.string().uuid(), finishedAt: z.string(), isCurrent: z.boolean() })
    .nullable(),
  conflict: z
    .object({
      constraint: z.enum(["capacity", "homogeneity"]),
      confirmed: z.array(
        z.object({
          registrationId: z.string().uuid(),
          firstName: z.string(),
          lastName: z.string(),
        }),
      ),
    })
    .nullable(),
  capacity: z.object({
    baseBeds: z.number().int(),
    extraBeds: z.number().int(),
    confirmed: z.number().int(),
    pending: z.number().int(),
    waitlisted: z.number().int(),
    proposal: z
      .object({
        suitable: z.number().int(),
        unsuitable: z.number().int(),
        manual: z.number().int(),
        baseUsed: z.number().int(),
        extraUsed: z.number().int(),
      })
      .optional(),
  }),
  queues: z.array(
    z.object({
      value: z.string().nullable(),
      pending: z.number().int(),
      waitlisted: z.number().int(),
      suitable: z.number().int().optional(),
      unsuitable: z.number().int().optional(),
    }),
  ),
  manualCount: z.number().int(),
  order: z.array(
    z.object({
      registrationId: z.string().uuid(),
      firstName: z.string(),
      lastName: z.string(),
      queuedAt: z.string(),
      status: z.enum(["pending", "waitlisted"]),
      position: z.number().int(),
      answer: z.string().nullable(),
      determinedValue: z.string().nullable(),
      effectiveValue: z.string().nullable(),
      /** An organizer moved the person in this term's order. */
      isMovedByHand: z.boolean(),
      result: resultSchema.optional(),
      reason: reasonSchema.optional(),
    }),
  ),
})

export type TermEvaluationData = z.infer<typeof termEvaluationSchema>

const runStatusSchema = z.enum(["solved", "infeasible", "timeout", "failed"])

export const runListItemSchema = z.object({
  id: z.string().uuid(),
  status: runStatusSchema,
  startedAt: z.string(),
  finishedAt: z.string(),
  triggeredBy: z.object({ id: z.string(), name: z.string() }).nullable(),
  inputVersion: z.number().int(),
  isCurrent: z.boolean(),
  summary: z
    .object({
      suitable: z.number().int(),
      unsuitable: z.number().int(),
      manual: z.number().int(),
    })
    .nullable(),
})

export type RunListItem = z.infer<typeof runListItemSchema>

// One page of the history, newest first; `nextCursor` is handed back for the
// next page and is null on the last one.
export const runListSchema = z.object({
  runs: z.array(runListItemSchema),
  nextCursor: z.string().nullable(),
})

const evidencePersonSchema = z.object({
  registrationId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  queuedAt: z.string(),
  answer: z.string().nullable(),
  manualValue: z.string().nullable(),
  effectiveValue: z.string().nullable(),
  position: z.number().int().optional(),
  result: resultSchema.optional(),
  reason: reasonSchema.optional(),
})

export const runEvidenceSchema = runListItemSchema.extend({
  termId: z.string().uuid(),
  termLabel: z.string(),
  solverVersion: z.string(),
  hardAttribute: hardAttributeSchema.nullable(),
  rooms: z.array(
    z.object({
      roomId: z.string().uuid(),
      label: z.string(),
      baseBeds: z.number().int(),
      extraBeds: z.number().int(),
    }),
  ),
  confirmed: z.array(evidencePersonSchema),
  isOrderManual: z.boolean(),
  order: z.array(evidencePersonSchema),
  conflict: z
    .object({
      constraint: z.enum(["capacity", "homogeneity"]),
      confirmed: z.array(
        z.object({
          registrationId: z.string().uuid(),
          firstName: z.string(),
          lastName: z.string(),
        }),
      ),
    })
    .optional(),
  error: z.string().nullable(),
})

export type RunEvidence = z.infer<typeof runEvidenceSchema>

const movePersonSchema = z.object({
  registrationId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
})

/** One manual change of a term's order, immutable. */
export const moveRecordSchema = z.object({
  id: z.string().uuid(),
  createdAt: z.string(),
  actor: z.object({ id: z.string(), name: z.string() }),
  reason: z.string(),
  termId: z.string().uuid(),
  termLabel: z.string(),
  person: movePersonSchema,
  /** The effective value; null for the one queue without a hard attribute. */
  queue: z.string().nullable(),
  placement: z.enum(["before", "after"]),
  target: movePersonSchema,
  /** In the term order; 1 is the highest priority. */
  fromPosition: z.number().int(),
  toPosition: z.number().int(),
  inputVersion: z.number().int(),
})

export type MoveRecord = z.infer<typeof moveRecordSchema>

const participationSchema = z.enum(["pending", "confirmed", "waitlisted", "cancelled"])

/** One saved change of a person's participation in a term. */
export const decisionRecordSchema = z.object({
  id: z.string().uuid(),
  createdAt: z.string(),
  actor: z.object({ id: z.string(), name: z.string() }),
  kind: z.enum(["bulk", "individual"]),
  termId: z.string().uuid(),
  termLabel: z.string(),
  from: participationSchema,
  to: participationSchema,
  /** The proposal a bulk confirmation used. */
  run: z.object({ id: z.string().uuid(), finishedAt: z.string() }).nullable(),
  /** People confirmed in the same request. */
  batchSize: z.number().int(),
})

export type DecisionRecord = z.infer<typeof decisionRecordSchema>

/** Potvrzení vhodných účastí z aktuálního návrhu (S3-02). */
export const confirmedProposalSchema = z.object({
  confirmed: z.array(
    z.object({
      registrationId: z.string().uuid(),
      firstName: z.string(),
      lastName: z.string(),
    }),
  ),
  isReplay: z.boolean(),
})

/** One person's decision in one term. */
export const participationDecidedSchema = z.object({
  status: z.enum(["confirmed", "waitlisted"]),
})

/** The accommodation of one registration in the organizer's detail (spec v4 §4). */
export const registrationAccommodationSchema = z.object({
  hardAttribute: hardAttributeSchema.nullable(),
  answer: z.string().nullable(),
  determination: z
    .object({
      value: z.string(),
      basedOnAnswer: z.string().nullable(),
      reason: z.string(),
      createdAt: z.string(),
      createdBy: z.object({ id: z.string(), name: z.string() }),
      isValid: z.boolean(),
    })
    .nullable(),
  effectiveValue: z.string().nullable(),
  needsDetermination: z.boolean(),
  decisions: z.array(decisionRecordSchema),
  history: z.array(
    z.object({
      id: z.string().uuid(),
      createdAt: z.string(),
      actor: z.object({ id: z.string(), name: z.string() }),
      reason: z.string(),
      answer: z.string().nullable(),
      previousValue: z.string().nullable(),
      value: z.string(),
    }),
  ),
  /** The person's moves in the terms' orders, newest first. */
  moves: z.array(moveRecordSchema),
})

export type RegistrationAccommodation = z.infer<typeof registrationAccommodationSchema>
