import {
  participantRegistrationSchema,
  type ParticipantRegistration,
} from "@/features/registrations/api/participantRegistrationSchemas"
import { NO_NEEDS } from "@/features/registrations/api/registrationSchemas"

// Preview data for the participant's own registrations, parsed with the API
// schema so it can't drift from the contract.

const uuid = (n: number) => `0190c0de-0000-7000-8000-${String(n).padStart(12, "0")}`

const SUMMER_CAMP = {
  name: "Letní tábor Modrá Hora 2027",
  location: "Tábořiště Modrá Hora, Horní Lhota 12, 539 01 Hlinsko",
}

/** Confirmed for July, partly paid, waitlisted for August. */
export const OWN_REGISTRATION: ParticipantRegistration = participantRegistrationSchema.parse({
  id: uuid(1),
  receivedAt: "2027-03-02T09:15:00.000Z",
  event: SUMMER_CAMP,
  terms: [
    {
      termId: uuid(101),
      label: "Turnus 1",
      startDate: "2027-07-04",
      endDate: "2027-07-17",
      priceMinor: 450_000,
      status: "confirmed",
    },
    {
      termId: uuid(102),
      label: "Turnus 2",
      startDate: "2027-08-01",
      endDate: "2027-08-14",
      priceMinor: 450_000,
      status: "waitlisted",
    },
  ],
  selectedPriceMinor: 900_000,
  amountDueMinor: 450_000,
  paidMinor: 200_000,
  balanceMinor: 250_000,
  paymentInstructions: {
    amountMinor: 250_000,
    variableSymbol: "2700001",
    account: { prefix: null, number: "2501234567", bankCode: "2010" },
    reminderAt: "2027-03-16T09:15:00.000Z",
  },
  paymentLinkToken: "a".repeat(64),
  payments: [
    { id: uuid(501), receivedOn: "2027-03-05", amountMinor: 200_000, source: "organizer" },
  ],
  refunds: [],
  refundedMinor: 0,
  contact: {
    firstName: "Jana",
    lastName: "Nováková",
    email: "jana.novakova@seznam.cz",
    phone: "+420604123456",
    gender: "female",
    genderOther: null,
  },
  version: 0,
  needs: {
    transportThere: "shared",
    transportThereNote: "Nastupujeme v Pardubicích u hlavního nádraží.",
    transportBack: "own",
    transportBackNote: "",
    hasNoDietRestriction: false,
    diet: ["vegetarian", "lactose_free"],
    dietNote: "Bez ořechů.",
    health: "Astma, s sebou inhalátor.\nPři zátěži delší přestávky.",
  },
  isCancelled: false,
  canChange: true,
})

/** A settled registration of another event. */
export const SETTLED_REGISTRATION: ParticipantRegistration = participantRegistrationSchema.parse({
  id: uuid(6),
  receivedAt: "2027-02-11T18:40:00.000Z",
  event: { name: "Jarní výlet na Sněžku", location: "Pec pod Sněžkou" },
  terms: [
    {
      termId: uuid(104),
      label: "Sobota",
      startDate: "2027-04-17",
      endDate: "2027-04-17",
      priceMinor: 35_000,
      status: "confirmed",
    },
  ],
  selectedPriceMinor: 35_000,
  amountDueMinor: 35_000,
  paidMinor: 35_000,
  balanceMinor: 0,
  paymentInstructions: null,
  paymentLinkToken: null,
  payments: [{ id: uuid(502), receivedOn: "2027-02-14", amountMinor: 35_000, source: "organizer" }],
  refunds: [],
  refundedMinor: 0,
  contact: {
    firstName: "Jana",
    lastName: "Nováková",
    email: "jana.novakova@seznam.cz",
    phone: "+420604123456",
    gender: null,
    genderOther: null,
  },
  version: 0,
  needs: NO_NEEDS,
  isCancelled: false,
  canChange: true,
})

/** A registration whose selected term has already ended. */
const PAST_REGISTRATION: ParticipantRegistration = participantRegistrationSchema.parse({
  ...SETTLED_REGISTRATION,
  id: uuid(7),
  receivedAt: "2025-02-11T18:40:00.000Z",
  event: { name: "Jarní výlet na Sněžku 2025", location: "Pec pod Sněžkou" },
  terms: SETTLED_REGISTRATION.terms.map((term) => ({
    ...term,
    termId: uuid(105),
    startDate: "2025-04-17",
    endDate: "2025-04-17",
  })),
  payments: SETTLED_REGISTRATION.payments.map((payment) => ({
    ...payment,
    id: uuid(503),
    receivedOn: "2025-02-14",
  })),
})

export const OWN_REGISTRATIONS: ParticipantRegistration[] = [
  OWN_REGISTRATION,
  SETTLED_REGISTRATION,
  PAST_REGISTRATION,
]

/** Terms of the event the registration could move to. */
export const AVAILABLE_TERMS = [
  ...OWN_REGISTRATION.terms.map(({ termId, label, startDate, endDate, priceMinor }) => ({
    termId,
    label,
    startDate,
    endDate,
    priceMinor,
  })),
  {
    termId: uuid(103),
    label: "Turnus 3",
    startDate: "2027-08-15",
    endDate: "2027-08-28",
    priceMinor: 450_000,
  },
]
