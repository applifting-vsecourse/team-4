import {
  changeFormSchema,
  eventPaymentsSchema,
  eventToDoSchema,
  registrationDetailSchema,
  registrationEmailListSchema,
  registrationListSchema,
  registrationSummarySchema,
  type ChangeForm,
  type EventPayments,
  type EventToDo,
  type RegistrationDetail,
  type RegistrationEmail,
  type RegistrationList,
  type RegistrationSummary,
} from "@/features/registrations/api/eventRegistrationSchemas"
import { NO_NEEDS } from "@/features/registrations/api/registrationSchemas"

// Preview and test data for registrations. Every factory parses its result
// with the API schema, so a fixture that no longer matches the contract fails
// loudly instead of rendering a state the server cannot produce. Values are
// fixed (no Date.now(), no random ids) so stories render the same every time.

const uuid = (n: number) => `0190c0de-0000-7000-8000-${String(n).padStart(12, "0")}`

export const TERM_JULY = {
  termId: uuid(101),
  label: "Turnus 1",
  startDate: "2027-07-04",
  endDate: "2027-07-17",
  priceMinor: 450_000,
  status: "confirmed",
} as const

export const TERM_AUGUST = {
  termId: uuid(102),
  label: "Turnus 2",
  startDate: "2027-08-01",
  endDate: "2027-08-14",
  priceMinor: 450_000,
  status: "waitlisted",
} as const

export function makeRegistrationSummary(
  overrides: Partial<RegistrationSummary> = {},
): RegistrationSummary {
  return registrationSummarySchema.parse({
    id: uuid(1),
    receivedAt: "2027-03-02T09:15:00.000Z",
    firstName: "Anna",
    lastName: "Nováková",
    email: "anna.novakova@example.cz",
    phone: "+420 601 234 567",
    terms: [TERM_JULY],
    amountDueMinor: 450_000,
    paidMinor: 0,
    refundedMinor: 0,
    balanceMinor: 450_000,
    paymentState: "unpaid",
    ...overrides,
  })
}

/** One registration in every payment state, oldest first, as the server sorts them. */
export function makeRegistrationList(
  registrations: RegistrationSummary[] = [
    makeRegistrationSummary(),
    makeRegistrationSummary({
      id: uuid(2),
      receivedAt: "2027-03-03T17:40:00.000Z",
      firstName: "Jakub",
      lastName: "Dvořák",
      email: "jakub.dvorak@example.cz",
      paidMinor: 200_000,
      balanceMinor: 250_000,
      paymentState: "partial",
    }),
    makeRegistrationSummary({
      id: uuid(3),
      receivedAt: "2027-03-05T07:05:00.000Z",
      firstName: "Eliška",
      lastName: "Svobodová",
      email: "eliska.svobodova@example.cz",
      paidMinor: 450_000,
      balanceMinor: 0,
      paymentState: "paid",
    }),
    makeRegistrationSummary({
      id: uuid(4),
      receivedAt: "2027-03-06T12:30:00.000Z",
      firstName: "Tomáš",
      lastName: "Černý",
      email: "tomas.cerny@example.cz",
      paidMinor: 500_000,
      balanceMinor: -50_000,
      paymentState: "overpaid",
    }),
    makeRegistrationSummary({
      id: uuid(5),
      receivedAt: "2027-03-08T20:10:00.000Z",
      firstName: "Klára",
      lastName: "Procházková",
      email: "klara.prochazkova@example.cz",
      terms: [TERM_AUGUST],
      amountDueMinor: 0,
      balanceMinor: 0,
      paymentState: "none",
    }),
  ],
): RegistrationList {
  return registrationListSchema.parse({ total: registrations.length, registrations })
}

export function makeRegistrationDetail(
  overrides: Partial<RegistrationDetail> = {},
): RegistrationDetail {
  return registrationDetailSchema.parse({
    ...makeRegistrationSummary(),
    selectedPriceMinor: 450_000,
    reminderAt: "2027-03-16T09:15:00.000Z",
    variableSymbol: "2700001",
    payments: [],
    refunds: [],
    needs: NO_NEEDS,
    version: 0,
    gender: "female",
    genderOther: null,
    requiresManualAccommodation: false,
    answers: [],
    ...overrides,
  })
}

/** A term the registration does not hold yet, open for adding. */
export const TERM_SEPTEMBER = {
  termId: uuid(103),
  label: "Turnus 3",
  startDate: "2027-09-05",
  endDate: "2027-09-11",
  priceMinor: 390_000,
} as const

/** What the organizer's edit form offers beside the detail. */
export function makeChangeForm(overrides: Partial<ChangeForm> = {}): ChangeForm {
  const available = ({ status: _status, ...term }: typeof TERM_JULY | typeof TERM_AUGUST) => term
  return changeFormSchema.parse({
    availableTerms: [available(TERM_JULY), available(TERM_AUGUST), TERM_SEPTEMBER],
    questions: [],
    questionsVersion: "q0",
    answers: [],
    missingAnswers: [],
    isGenderRequired: true,
    ...overrides,
  })
}

// The payments overview is derived from the list above, so its amounts and
// links match what the registration list and detail show. Variable symbols
// match the bank transaction fixtures.
const paymentRegistration = (registration: RegistrationSummary, index: number) => ({
  id: registration.id,
  firstName: registration.firstName,
  lastName: registration.lastName,
  variableSymbol: registration.amountDueMinor > 0 ? `100${index + 1}` : null,
})

const balancesOf = (registrations: RegistrationSummary[]) =>
  registrations.flatMap((registration, index) =>
    registration.paymentState === "none"
      ? []
      : [
          {
            registration: paymentRegistration(registration, index),
            amountDueMinor: registration.amountDueMinor,
            paidMinor: registration.paidMinor,
            refundedMinor: registration.refundedMinor,
            balanceMinor: registration.balanceMinor,
            paymentState: registration.paymentState,
          },
        ],
  )

/** Payments of the partial, the paid and the overpaid registration, newest first. */
export function makeEventPayments(): EventPayments {
  const registrations = makeRegistrationList().registrations
  const of = (index: number) => {
    const registration = registrations[index]
    if (!registration) throw new Error(`The registration list has no row ${index}`)
    return paymentRegistration(registration, index)
  }
  return eventPaymentsSchema.parse({
    refunds: [],
    payments: [
      {
        id: uuid(803),
        receivedOn: "2027-03-15",
        amountMinor: 450_000,
        source: "organizer",
        registration: of(2),
      },
      {
        id: uuid(805),
        receivedOn: "2027-03-12",
        amountMinor: 50_000,
        source: "qr_link",
        registration: of(3),
      },
      {
        id: uuid(802),
        receivedOn: "2027-03-09",
        amountMinor: 200_000,
        source: "organizer",
        registration: of(1),
      },
      {
        id: uuid(804),
        receivedOn: "2027-03-07",
        amountMinor: 450_000,
        source: "organizer",
        registration: of(3),
      },
    ],
    balances: balancesOf(registrations),
  })
}

/** Nothing received yet: every registration with an obligation still owes all of it. */
export function makeEventWithoutPayments(): EventPayments {
  const unpaid = makeRegistrationList().registrations.map((registration) =>
    registration.paymentState === "none"
      ? registration
      : {
          ...registration,
          paidMinor: 0,
          balanceMinor: registration.amountDueMinor,
          paymentState: "unpaid" as const,
        },
  )
  return eventPaymentsSchema.parse({ payments: [], refunds: [], balances: balancesOf(unpaid) })
}

/**
 * K vyřízení of the summer camp: Turnus 1 has someone waiting for the
 * evaluation and a confirmed person without a room; Turnus 2 is settled.
 */
export function makeEventToDo(overrides: Partial<EventToDo> = {}): EventToDo {
  return eventToDoSchema.parse({
    pendingRequestCount: 0,
    failedEmails: { registrations: [], total: 0 },
    terms: [
      { termId: uuid(101), label: "Turnus 1", pending: 1, unplaced: 1 },
      { termId: uuid(102), label: "Turnus 2", pending: 0, unplaced: 0 },
    ],
    ...overrides,
  })
}

/** The e-mails of the detail's registration: one handed over, one failed for good, one waiting to be retried. */
export function makeRegistrationEmails(): RegistrationEmail[] {
  return registrationEmailListSchema.parse({
    emails: [
      {
        id: uuid(301),
        type: "participant_update",
        recipientEmail: "anna@example.com",
        status: "pending",
        attempts: 1,
        createdAt: "2027-03-12T08:00:00.000Z",
        updatedAt: "2027-03-12T08:01:00.000Z",
        nextAttemptAt: "2027-03-12T08:06:00.000Z",
        failureCode: "provider_unavailable",
      },
      {
        id: uuid(302),
        type: "participant_update",
        recipientEmail: "anna@example.com",
        status: "failed",
        attempts: 1,
        createdAt: "2027-03-11T08:00:00.000Z",
        updatedAt: "2027-03-11T08:00:05.000Z",
        nextAttemptAt: null,
        failureCode: "recipient_rejected",
      },
      {
        id: uuid(303),
        type: "registration_confirmation",
        recipientEmail: "anna@example.com",
        status: "accepted",
        attempts: 1,
        createdAt: "2027-03-10T08:00:00.000Z",
        updatedAt: "2027-03-10T08:00:02.000Z",
        nextAttemptAt: null,
        failureCode: null,
      },
    ],
  }).emails
}
