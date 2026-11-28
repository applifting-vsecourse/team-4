import { z } from "zod"

import { answerViewSchema } from "@/features/registrations/api/questionSchemas"
import {
  activeParticipationStatusSchema,
  genderOtherSchema,
  genderSchema,
  participationStatusSchema,
  receivedPaymentSchema,
  registrationNeedsSchema,
} from "@/features/registrations/api/registrationSchemas"

// The organizer's view of an event's registrations (S2-11). Amounts are
// derived by the server (data-model.md §3.9); the client only shows them.

export const paymentStateSchema = z.enum(["none", "unpaid", "partial", "paid", "overpaid"])

export type PaymentState = z.infer<typeof paymentStateSchema>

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
  paidMinor: z.number().int(),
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
  /** Transport, diet and health (F63). */
  needs: registrationNeedsSchema,
  /** Sent back as `expectedVersion` when correcting the needs. */
  version: z.number().int(),
  /** The participant's voluntary answer for accommodation; null when not answered. */
  gender: genderSchema.nullable(),
  genderOther: genderOtherSchema,
  /** "Jiná odpověď", "Nechci uvést" or no answer: the organizer decides the accommodation. */
  requiresManualAccommodation: z.boolean(),
  /** Every question of the organizer (#485) with the answer given or none. */
  answers: z.array(answerViewSchema),
})

export type RegistrationSummary = z.infer<typeof registrationSummarySchema>
export type RegistrationList = z.infer<typeof registrationListSchema>
export type RegistrationDetail = z.infer<typeof registrationDetailSchema>

/** Who a payment or a balance belongs to (S4-09). */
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

/** Amounts of one registration, computed by the server as in the list and detail. */
export const registrationBalanceSchema = z.object({
  registration: paymentRegistrationSchema,
  amountDueMinor: z.number().int(),
  paidMinor: z.number().int(),
  /** Positive a debt, zero settled, negative an overpayment. */
  balanceMinor: z.number().int(),
  paymentState: paymentStateSchema,
})

/** Správa akce → Platby: payments newest first, balances by the oldest registration. */
export const eventPaymentsSchema = z.object({
  payments: z.array(eventPaymentSchema),
  balances: z.array(registrationBalanceSchema),
})

export type EventPayment = z.infer<typeof eventPaymentSchema>
export type RegistrationBalance = z.infer<typeof registrationBalanceSchema>
export type EventPayments = z.infer<typeof eventPaymentsSchema>

/** One term on Přehled (F36): participations, beds and saved rooms. */
export const termOverviewSchema = z.object({
  termId: z.string().uuid(),
  label: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  confirmed: z.number().int().nonnegative(),
  pending: z.number().int().nonnegative(),
  waitlisted: z.number().int().nonnegative(),
  baseBeds: z.number().int().nonnegative(),
  extraBeds: z.number().int().nonnegative(),
  placed: z.number().int().nonnegative(),
  unplaced: z.number().int().nonnegative(),
})

/** Správa akce → Přehled (F36). */
export const eventOverviewSchema = z.object({
  peopleCount: z.number().int().nonnegative(),
  confirmedTotal: z.number().int().nonnegative(),
  pendingTotal: z.number().int().nonnegative(),
  waitlistedTotal: z.number().int().nonnegative(),
  terms: z.array(termOverviewSchema),
  payments: z.object({
    receivedMinor: z.number().int(),
    debtMinor: z.number().int().nonnegative(),
    paidCount: z.number().int().nonnegative(),
    partialCount: z.number().int().nonnegative(),
    unpaidCount: z.number().int().nonnegative(),
  }),
  pendingRequestCount: z.number().int().nonnegative(),
})

export type TermOverview = z.infer<typeof termOverviewSchema>
export type EventOverview = z.infer<typeof eventOverviewSchema>

/** The list filters; they live in the URL, so a refresh keeps them. */
export const registrationFilterSchema = z.object({
  termId: z.string().uuid().optional().catch(undefined),
  status: activeParticipationStatusSchema.optional().catch(undefined),
  payment: paymentStateSchema.optional().catch(undefined),
  q: z.string().max(120).optional().catch(undefined),
})

export type RegistrationFilter = z.infer<typeof registrationFilterSchema>
