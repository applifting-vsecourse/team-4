import { z } from "zod"

import { availableTermSchema } from "@/features/registrations/api/participantRegistrationSchemas"
import {
  answerSchema,
  answerViewSchema,
  formQuestionSchema,
} from "@/features/registrations/api/questionSchemas"
import {
  activeParticipationStatusSchema,
  genderOtherSchema,
  genderSchema,
  participationStatusSchema,
  receivedPaymentSchema,
  recordedRefundSchema,
  registrationNeedsSchema,
} from "@/features/registrations/api/registrationSchemas"

// The organizer's view of an event's registrations. Amounts are derived by the
// server (data-model.md §3.9); the client only shows them.

export const paymentStateSchema = z.enum(["none", "unpaid", "partial", "paid", "overpaid"])

export type PaymentState = z.infer<typeof paymentStateSchema>

/** Organizer-facing URL filters; `owing` groups the API's unpaid and partial states. */
export const paymentFilterSchema = z.enum(["none", "owing", "paid", "overpaid"])
export type PaymentFilter = z.infer<typeof paymentFilterSchema>

const registrationTermSchema = z.object({
  termId: z.string().uuid(),
  label: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  priceMinor: z.number().int(),
  status: participationStatusSchema,
})

export const registrationSummarySchema = z.object({
  id: z.string().uuid(),
  receivedAt: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  phone: z.string(),
  terms: z.array(registrationTermSchema),
  amountDueMinor: z.number().int(),
  /** Received payments minus refunds made. */
  paidMinor: z.number().int(),
  refundedMinor: z.number().int(),
  /** Positive a debt, zero settled, negative an overpayment. */
  balanceMinor: z.number().int(),
  paymentState: paymentStateSchema,
})

export const registrationListSchema = z.object({
  /** All registrations of the event, whatever the filters. */
  total: z.number().int(),
  registrations: z.array(registrationSummarySchema),
})

export const registrationDetailSchema = registrationSummarySchema.extend({
  selectedPriceMinor: z.number().int(),
  /** Payment reminder, not a deadline; null while nothing is due. */
  reminderAt: z.string().nullable(),
  variableSymbol: z.string().nullable(),
  payments: z.array(receivedPaymentSchema),
  /** Refunds already made, oldest first. */
  refunds: z.array(recordedRefundSchema),
  /** Transport, diet and health. */
  needs: registrationNeedsSchema,
  /** Sent back as `expectedVersion` when correcting the needs. */
  version: z.number().int(),
  /** The participant's voluntary answer for accommodation; null when not answered. */
  gender: genderSchema.nullable(),
  genderOther: genderOtherSchema,
  /** "Jiná odpověď", "Nechci uvést" or no answer: the organizer decides the accommodation. */
  requiresManualAccommodation: z.boolean(),
  /** Every question of the organizer with the answer given or none. */
  answers: z.array(answerViewSchema),
})

/** What the organizer's edit form offers beside the detail. */
export const changeFormSchema = z.object({
  /** Every term of the event, by start, with today's price. */
  availableTerms: z.array(availableTermSchema),
  /** The categorical questions of the form, in form order. */
  questions: z.array(formQuestionSchema),
  /** Sent back with a change; another one is refused. */
  questionsVersion: z.string(),
  /** The answers given; a question without one is not answered. */
  answers: z.array(answerSchema),
  /** Required questions without an answer: any change but a cancellation alone answers them. */
  missingAnswers: z.array(z.string().uuid()),
  /** Rooms are split by gender: an answer is needed except to cancel alone. */
  isGenderRequired: z.boolean(),
})

export type ChangeForm = z.infer<typeof changeFormSchema>

export type RegistrationSummary = z.infer<typeof registrationSummarySchema>
export type RegistrationList = z.infer<typeof registrationListSchema>
export type RegistrationDetail = z.infer<typeof registrationDetailSchema>

/** Who a payment or a balance belongs to. */
const paymentRegistrationSchema = z.object({
  id: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  /** Null while nothing is due. */
  variableSymbol: z.string().nullable(),
})

/** A received payment of the event, with the registration it was recorded to. */
export const eventPaymentSchema = receivedPaymentSchema.extend({
  registration: paymentRegistrationSchema,
})

/** A refund of the event, with the registration it was recorded to. */
export const eventRefundSchema = recordedRefundSchema.extend({
  registration: paymentRegistrationSchema,
})

/** Amounts of one registration, computed by the server as in the list and detail. */
export const registrationBalanceSchema = z.object({
  registration: paymentRegistrationSchema,
  amountDueMinor: z.number().int(),
  /** Received payments minus refunds made. */
  paidMinor: z.number().int(),
  refundedMinor: z.number().int(),
  /** Positive a debt, zero settled, negative an overpayment. */
  balanceMinor: z.number().int(),
  paymentState: paymentStateSchema,
})

/** Payments newest first, balances by the oldest registration. */
export const eventPaymentsSchema = z.object({
  payments: z.array(eventPaymentSchema),
  refunds: z.array(eventRefundSchema),
  balances: z.array(registrationBalanceSchema),
})

export type EventPayment = z.infer<typeof eventPaymentSchema>
export type EventRefund = z.infer<typeof eventRefundSchema>
export type RegistrationBalance = z.infer<typeof registrationBalanceSchema>
export type EventPayments = z.infer<typeof eventPaymentsSchema>

/** One term in K vyřízení: what waits in it. */
export const termToDoSchema = z.object({
  termId: z.string().uuid(),
  label: z.string(),
  /** Participations waiting for the evaluation. */
  pending: z.number().int().nonnegative(),
  /** Confirmed participations without a saved room. */
  unplaced: z.number().int().nonnegative(),
})

/** A registration with a transactional e-mail that could not be sent. */
export const failedEmailRegistrationSchema = z.object({
  registrationId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  failedCount: z.number().int().positive(),
})

export const eventToDoSchema = z.object({
  pendingRequestCount: z.number().int().nonnegative(),
  terms: z.array(termToDoSchema),
  failedEmails: z.object({
    /** The latest failure first; bounded, so `total` can be larger. */
    registrations: z.array(failedEmailRegistrationSchema),
    total: z.number().int().nonnegative(),
  }),
})

export type FailedEmailRegistration = z.infer<typeof failedEmailRegistrationSchema>

export type TermToDo = z.infer<typeof termToDoSchema>
export type EventToDo = z.infer<typeof eventToDoSchema>

/** The list filters; they live in the URL, so a refresh keeps them. */
export const registrationFilterSchema = z.object({
  termId: z.string().uuid().optional().catch(undefined),
  status: activeParticipationStatusSchema.optional().catch(undefined),
  payment: paymentFilterSchema.optional().catch(undefined),
  q: z.string().max(120).optional().catch(undefined),
})

export type RegistrationFilter = z.infer<typeof registrationFilterSchema>

export const emailFailureCodeSchema = z.enum([
  "recipient_rejected",
  "provider_unavailable",
  "not_built",
  "not_sent",
  "abandoned",
  "unknown",
])

/** One transactional e-mail of a registration; never its content. */
export const registrationEmailSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(["registration_confirmation", "participant_magic_link", "participant_update"]),
  recipientEmail: z.string(),
  status: z.enum(["pending", "sending", "accepted", "failed"]),
  attempts: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
  nextAttemptAt: z.string().nullable(),
  failureCode: emailFailureCodeSchema.nullable(),
})

export const registrationEmailListSchema = z.object({
  emails: z.array(registrationEmailSchema),
})

export type RegistrationEmail = z.infer<typeof registrationEmailSchema>
