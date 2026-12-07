import { z } from "zod"

import {
  genderOtherSchema,
  genderSchema,
  participationStatusSchema,
  registrationNeedsSchema,
  type Gender,
  type RegistrationNeeds,
} from "@/features/registrations/api/registrationSchemas"

// Participant changes of an own registration and the organizer's approval.
// Amounts and outcomes are worked out by the server; the client only shows them
// and sends back what the participant confirmed.

export const changeKindSchema = z.enum([
  "data",
  "move",
  "add_terms",
  "cancel_terms",
  "cancel_all",
  "roommates",
])

export type ChangeKind = z.infer<typeof changeKindSchema>

export const changeStatusSchema = z.enum(["pending", "applied", "approved", "rejected"])

export type ChangeStatus = z.infer<typeof changeStatusSchema>

const plannedTermSchema = z.object({
  termId: z.string().uuid(),
  label: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  priceMinor: z.number().int(),
  /** Null where the term is not part of the registration. */
  original: participationStatusSchema.nullable(),
  proposed: participationStatusSchema.nullable(),
})

const moneySchema = z.object({
  /** Σ confirmed terms. */
  dueMinor: z.number().int(),
  paidMinor: z.number().int(),
  /** Due − paid: positive a debt, negative an overpayment. */
  balanceMinor: z.number().int(),
})

/** Transport and diet as a change keeps them: never the health text. */
const changeNeedsSchema = registrationNeedsSchema.omit({ health: true })

export type ChangeNeeds = z.infer<typeof changeNeedsSchema>

/** How the health note changed; the text is saved at once and never kept in a change. */
export const healthChangeSchema = z.enum(["added", "changed", "cleared"])

export type HealthChange = z.infer<typeof healthChangeSchema>

export const changeSummarySchema = z.object({
  roommates: z
    .object({
      original: z.array(z.object({ registrationId: z.string().uuid(), name: z.string() })),
      proposed: z.array(z.object({ registrationId: z.string().uuid(), name: z.string() })),
    })
    .nullable()
    .optional(),
  values: z.array(
    z.discriminatedUnion("field", [
      z.object({
        field: z.enum(["firstName", "lastName", "phone"]),
        original: z.string(),
        proposed: z.string(),
      }),
      // Null is "not answered".
      z.object({
        field: z.literal("gender"),
        original: genderSchema.nullable(),
        proposed: genderSchema.nullable(),
      }),
      // Null is no own words for "Jiná odpověď".
      z.object({
        field: z.literal("genderOther"),
        original: genderOtherSchema,
        proposed: genderOtherSchema,
      }),
    ]),
  ),
  /** Changed answers to the organizer's questions. */
  answers: z.array(
    z.object({
      questionId: z.string().uuid(),
      question: z.string(),
      original: z.object({ optionId: z.string().uuid(), label: z.string() }).nullable(),
      proposed: z.object({ optionId: z.string().uuid(), label: z.string() }).nullable(),
    }),
  ),
  /** Transport and diet; null when they stay. */
  needs: z.object({ original: changeNeedsSchema, proposed: changeNeedsSchema }).nullable(),
  /** Null when the health note stays. */
  health: healthChangeSchema.nullable(),
  terms: z.array(plannedTermSchema),
  original: moneySchema,
  proposed: moneySchema,
})

export type ChangeSummaryData = z.infer<typeof changeSummarySchema>

export const changePreviewSchema = z.object({
  /** Sent back as `expectedVersion`. */
  version: z.number().int(),
  /** Sent back as `expectsApproval`. */
  requiresApproval: z.boolean(),
  kinds: z.array(changeKindSchema),
  moves: z.array(
    z.object({
      fromTermId: z.string().uuid(),
      toTermId: z.string().uuid(),
      /** Always "pending": the organizer decides the new term. */
      resultStatus: participationStatusSchema,
      /** The move gives up a confirmed place: send `acceptRelease: true`. */
      requiresReleaseConsent: z.boolean(),
    }),
  ),
  summary: changeSummarySchema,
})

export type ChangePreview = z.infer<typeof changePreviewSchema>

export const registrationChangeSchema = z.object({
  id: z.string().uuid(),
  registrationId: z.string().uuid(),
  status: changeStatusSchema,
  kinds: z.array(changeKindSchema),
  createdAt: z.string(),
  decidedAt: z.string().nullable(),
  summary: changeSummarySchema,
  /** Waiting, and the registration changed after the proposal was made. */
  isStale: z.boolean(),
  participant: z.object({ firstName: z.string(), lastName: z.string(), email: z.string() }),
  /** Who made it; the organizer's name only in the organizer's view. */
  author: z.object({
    role: z.enum(["participant", "organizer"]),
    name: z.string().nullable(),
  }),
})

export type RegistrationChange = z.infer<typeof registrationChangeSchema>

export const registrationChangeListSchema = z.object({
  changes: z.array(registrationChangeSchema),
})

export const submittedChangeSchema = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.enum(["applied", "requested"]), change: registrationChangeSchema }),
  z.object({ outcome: z.literal("roommates_applied") }),
])

/** What the participant proposes; a field left out stays as it is. */
export type ChangeProposal = {
  firstName?: string
  lastName?: string
  phone?: string
  /** Transport, diet and health as a whole. */
  needs?: RegistrationNeeds
  /** Null clears the answer back to "not answered". */
  gender?: Gender | null
  /** Own words for `other`; null removes them. */
  genderOther?: string | null
  moves: { fromTermId: string; toTermId: string; acceptRelease: boolean }[]
  cancelledTermIds: string[]
  /** Terms of the event added next to the current ones; left out is none. */
  addedTermIds?: string[]
  /** Answers to the organizer's questions; null removes one, left out keeps it. */
  answers?: { questionId: string; optionId: string | null }[]
  /** The questions version the form showed; another one is refused. */
  questionsVersion?: string
}

export type SubmitChangeInput = ChangeProposal & {
  expectedVersion: number
  expectsApproval: boolean
  /** Saved atomically with the participant's change, without organizer approval. */
  roommateRegistrationIds?: string[]
  /** Wishes loaded when the organizer opened the form, used for conflict detection. */
  expectedRoommateRegistrationIds?: string[]
}
