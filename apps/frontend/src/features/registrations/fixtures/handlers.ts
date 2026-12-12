import { http, HttpResponse } from "msw"
import { z } from "zod"

import { env } from "@/config/env"

import type {
  EventPayments,
  EventToDo,
  RegistrationEmail,
} from "@/features/registrations/api/eventRegistrationSchemas"
import type {
  AvailableTerm,
  ParticipantRegistration,
} from "@/features/registrations/api/participantRegistrationSchemas"
import type { QrPaymentPage } from "@/features/registrations/api/qrPaymentSchemas"
import type { ManagedQuestion, QuestionDraft } from "@/features/registrations/api/questionSchemas"
import type {
  ChangePreview,
  RegistrationChange,
} from "@/features/registrations/api/registrationChangeSchemas"
import type { RegistrationResult } from "@/features/registrations/api/registrationSchemas"
import {
  roommateWishesInputSchema,
  type RoommateWishes,
} from "@/features/registrations/api/roommateWishSchemas"
import {
  AVAILABLE_TERMS,
  OWN_REGISTRATIONS,
} from "@/features/registrations/fixtures/participantRegistrations"
import {
  makeQrPaymentPage,
  makeRegistrationResult,
} from "@/features/registrations/fixtures/publicRegistration"
import { NO_QUESTIONS, type OwnQuestions } from "@/features/registrations/fixtures/questions"
import {
  makeChangePreview,
  makeOwnChange,
} from "@/features/registrations/fixtures/registrationChanges"
import {
  makeChangeForm,
  makeEventPayments,
  makeEventToDo,
  makeRegistrationDetail,
  makeRegistrationEmails,
  makeRegistrationList,
} from "@/features/registrations/fixtures/registrations"
import { ORGANIZER_WISHES, STORED_WISHES } from "@/features/registrations/fixtures/roommateWishes"

// MSW handlers for registrations: the organizer's view of an event and the
// participant's own. Install with `msw.use(...)` in a story's `beforeEach`.

const QUESTIONS = `${env.VITE_API_URL}/organizations/:organizationId/events/:eventId/questions`
const EVENT_LIST = `${env.VITE_API_URL}/organizations/:organizationId/events/:eventId/registrations`
const EVENT_CHANGES = `${env.VITE_API_URL}/organizations/:organizationId/events/:eventId`
const OWN_LIST = `${env.VITE_API_URL}/participant/registrations`
const PUBLIC_SUBMIT = `${env.VITE_API_URL}/public/events/:publicId/registrations`
const QR_PAYMENT = `${env.VITE_API_URL}/public/payments/:token`

const qrPaymentInputSchema = z.object({ amountMinor: z.number().int() })

const notFound = () => HttpResponse.json({ message: "Not Found" }, { status: 404 })

export const registrationHandlers = {
  /** The public form saves the registration and answers with its result. */
  submitted: (result: RegistrationResult = makeRegistrationResult()) => [
    http.post(PUBLIC_SUBMIT, () => HttpResponse.json(result, { status: 201 })),
  ],
  /** The QR payment page; a payment lowers the debt by the amount paid. */
  qrPayment: (page: QrPaymentPage = makeQrPaymentPage()) => [
    http.get(QR_PAYMENT, () => HttpResponse.json(page)),
    http.post(QR_PAYMENT, async ({ request }) => {
      const { amountMinor } = qrPaymentInputSchema.parse(await request.json())
      return HttpResponse.json({
        paidMinor: amountMinor,
        balanceMinor: page.balanceMinor - amountMinor,
      })
    }),
  ],
  eventToDo: (toDo: EventToDo = makeEventToDo()) => [
    http.get(`${EVENT_CHANGES}/to-do`, () => HttpResponse.json(toDo)),
  ],
  /** The e-mails of every registration of the event. */
  registrationEmails: (emails: RegistrationEmail[] = makeRegistrationEmails()) => [
    http.get(`${EVENT_LIST}/:registrationId/emails`, () => HttpResponse.json({ emails })),
  ],
  /** Received payments and balances. */
  eventPayments: (overview: EventPayments = makeEventPayments()) => [
    http.get(`${EVENT_CHANGES}/payments`, () => HttpResponse.json(overview)),
  ],
  /** The saved list, kept in memory. */
  questions: (initial: ManagedQuestion[] = []) => {
    let questions = initial
    return [
      http.get(QUESTIONS, () => HttpResponse.json({ questions })),
      http.put(QUESTIONS, async ({ request }) => {
        const body = (await request.json()) as { questions: QuestionDraft[] }
        let n = 0
        const id = () => `0190c0de-0000-7000-8000-${String(990_000 + (n += 1)).padStart(12, "0")}`
        questions = body.questions.map((draft) => {
          const saved = questions.find((q) => q.id === draft.id)
          return {
            id: draft.id ?? id(),
            label: draft.label.trim(),
            isRequired: draft.isRequired,
            isAnswered: saved?.isAnswered ?? false,
            usedBy: saved?.usedBy ?? null,
            options: draft.options.map((option) => ({
              id: option.id ?? id(),
              label: option.label.trim(),
              isChosen: saved?.options.find((o) => o.id === option.id)?.isChosen ?? false,
            })),
          }
        })
        return HttpResponse.json({ questions })
      }),
    ]
  },
  event: () => [
    http.get(EVENT_LIST, () => HttpResponse.json(makeRegistrationList())),
    http.get(`${EVENT_CHANGES}/payments`, () => HttpResponse.json(makeEventPayments())),
    // Nothing waits unless a story says so.
    http.get(`${EVENT_CHANGES}/to-do`, () =>
      HttpResponse.json(
        makeEventToDo({
          terms: makeEventToDo().terms.map((term) => ({ ...term, pending: 0, unplaced: 0 })),
        }),
      ),
    ),
    http.get(`${EVENT_CHANGES}/change-requests`, () => HttpResponse.json({ changes: [] })),
    http.get(`${EVENT_LIST}/:registrationId/changes`, () => HttpResponse.json({ changes: [] })),
    http.get(`${EVENT_LIST}/:registrationId/emails`, () => HttpResponse.json({ emails: [] })),
    // The participant's roommate wishes, read-only for the organizer.
    http.get(`${EVENT_LIST}/:registrationId/roommate-wishes`, () =>
      HttpResponse.json(ORGANIZER_WISHES),
    ),
    // What the organizer's edit form offers.
    http.get(`${EVENT_LIST}/:registrationId/change-form`, () =>
      HttpResponse.json(makeChangeForm()),
    ),
    http.get(`${EVENT_LIST}/:registrationId`, () =>
      HttpResponse.json(
        makeRegistrationDetail({
          paidMinor: 200_000,
          balanceMinor: 250_000,
          paymentState: "partial",
          payments: [
            {
              id: "0190c0de-0000-7000-8000-000000000501",
              receivedOn: "2027-03-05",
              amountMinor: 200_000,
              source: "organizer",
            },
          ],
        }),
      ),
    ),
  ],
  own: () => [
    http.get(OWN_LIST, () => HttpResponse.json({ registrations: OWN_REGISTRATIONS })),
    http.get(`${OWN_LIST}/:registrationId/changes`, () => HttpResponse.json({ changes: [] })),
    http.get(`${OWN_LIST}/:registrationId`, ({ params }) => {
      const registration = OWN_REGISTRATIONS.find(({ id }) => id === params.registrationId)
      return registration
        ? HttpResponse.json({ ...registration, availableTerms: AVAILABLE_TERMS, ...NO_QUESTIONS })
        : notFound()
    }),
  ],
  /** Requests waiting for the organizer's decision, for the whole event. */
  eventChangeRequests: (changes: RegistrationChange[]) => [
    http.get(`${EVENT_CHANGES}/change-requests`, () => HttpResponse.json({ changes })),
  ],
  /** Changes of one registration as the organizer sees them. */
  registrationChanges: (changes: RegistrationChange[]) => [
    http.get(`${EVENT_LIST}/:registrationId/changes`, () => HttpResponse.json({ changes })),
  ],
  /** The own registration, changed for one story (cancelled, pending request…). */
  ownRegistration: (
    registration: ParticipantRegistration,
    availableTerms: AvailableTerm[] = AVAILABLE_TERMS,
    questions: OwnQuestions = NO_QUESTIONS,
  ) => [
    http.get(`${OWN_LIST}/:registrationId`, () =>
      HttpResponse.json({ ...registration, availableTerms, ...questions }),
    ),
  ],
  /** Stored changes of the own registration: requests and their history. */
  ownChanges: (changes: RegistrationChange[]) => [
    http.get(`${OWN_LIST}/:registrationId/changes`, () => HttpResponse.json({ changes })),
  ],
  /** Roommate wishes of the own registration; a save replaces them. */
  roommateWishes: (initial: RoommateWishes = STORED_WISHES) => {
    let stored = initial
    return [
      http.get(`${OWN_LIST}/:registrationId/roommate-wishes`, () => HttpResponse.json(stored)),
      http.put(`${OWN_LIST}/:registrationId/roommate-wishes`, async ({ request }) => {
        const { registrationIds } = roommateWishesInputSchema.parse(await request.json())
        const people = [...stored.wishes, ...stored.candidates]
        stored = {
          ...stored,
          wishes: registrationIds.flatMap(
            (id) => people.find(({ registrationId }) => registrationId === id) ?? [],
          ),
        }
        return HttpResponse.json(stored)
      }),
    ]
  },
  /** What the server shows before the organizer's change, and how it stores it. */
  managedChange: (preview: ChangePreview = makeChangePreview({ requiresApproval: false })) => [
    http.post(`${EVENT_LIST}/:registrationId/changes/preview`, () => HttpResponse.json(preview)),
    http.post(`${EVENT_LIST}/:registrationId/changes`, () =>
      HttpResponse.json(
        makeOwnChange({
          status: "applied",
          kinds: preview.kinds,
          summary: preview.summary,
          author: { role: "organizer", name: "Petr Svoboda" },
        }),
      ),
    ),
  ],
  /** What the server shows before a change, and how it stores it. */
  ownChange: (
    preview: ChangePreview = makeChangePreview(),
    outcome: "applied" | "requested" = preview.requiresApproval ? "requested" : "applied",
  ) => [
    http.post(`${OWN_LIST}/:registrationId/changes/preview`, () => HttpResponse.json(preview)),
    http.post(`${OWN_LIST}/:registrationId/changes`, () =>
      HttpResponse.json({
        outcome,
        change: makeOwnChange({
          status: outcome === "applied" ? "applied" : "pending",
          kinds: preview.kinds,
          summary: preview.summary,
        }),
      }),
    ),
  ],
}
