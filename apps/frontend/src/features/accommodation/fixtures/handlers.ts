import { http, HttpResponse } from "msw"

import { env } from "@/config/env"

import type {
  EventAttribute,
  RunListItem,
  TermEvaluationData,
} from "@/features/accommodation/api/evaluationSchemas"
import type {
  RoomProposalPreferences,
  TermRoomProposalData,
  TermWishes,
} from "@/features/accommodation/api/roomProposalSchemas"
import {
  makeHardAttributeSetting,
  makeMoves,
  makeRegistrationAccommodation,
  makeRunEvidence,
  makeRuns,
  makeTermEvaluation,
} from "@/features/accommodation/fixtures/evaluation"
import {
  makeRoomProposalPreferences,
  makeTermRoomProposal,
  makeTermWishes,
} from "@/features/accommodation/fixtures/roomProposal"

// MSW handlers for the term evaluation of an event. Install with `msw.use(...)`
// in a story's `beforeEach`.

const EVENT = `${env.VITE_API_URL}/organizations/:organizationId/events/:eventId`
const BASE = `${EVENT}/accommodation`
const REGISTRATION = `${EVENT}/registrations/:registrationId/accommodation`

export const accommodationHandlers = {
  /** The evaluation of the term, changed for one story (stale, failed, conflict…). */
  termEvaluation: (evaluation: TermEvaluationData) => [
    http.get(`${BASE}/terms/:termId/evaluation`, () => HttpResponse.json(evaluation)),
  ],
  /** The history of a term, a page at a time; the cursor is the offset of the next page. */
  termRuns: (runs: RunListItem[], pageSize = 25) => [
    http.get(`${BASE}/terms/:termId/runs`, ({ request }) => {
      const params = new URL(request.url).searchParams
      const offset = Number(params.get("cursor") ?? 0)
      const next = offset + Math.min(Number(params.get("limit") ?? pageSize), pageSize)
      return HttpResponse.json({
        runs: runs.slice(offset, next),
        nextCursor: next < runs.length ? String(next) : null,
      })
    }),
  ],
  /** The first page of the history loads; the page after it fails once, then loads. */
  termRunsNextPageFailedOnce: (runs: RunListItem[], pageSize = 25) => {
    let hasFailed = false
    return [
      http.get(`${BASE}/terms/:termId/runs`, ({ request }) => {
        const params = new URL(request.url).searchParams
        if (!hasFailed && params.has("cursor")) {
          hasFailed = true
          return HttpResponse.json({ statusCode: 500 }, { status: 500 })
        }
        const offset = Number(params.get("cursor") ?? 0)
        const next = offset + pageSize
        return HttpResponse.json({
          runs: runs.slice(offset, next),
          nextCursor: next < runs.length ? String(next) : null,
        })
      }),
    ]
  },
  /** The event's hard attribute, `null` when rooms are not split. */
  hardAttribute: (hardAttribute: string | null) => [
    http.get(`${BASE}/hard-attribute`, () =>
      HttpResponse.json(makeHardAttributeSetting(hardAttribute)),
    ),
  ],
  /** Gender and the event's own questions; a save keeps what was sent. */
  attributeRules: (questions: EventAttribute[], hardAttribute: string | null = null) => {
    let setting = makeHardAttributeSetting(hardAttribute, questions)
    return [
      http.get(`${BASE}/hard-attribute`, () => HttpResponse.json(setting)),
      http.put(`${BASE}/hard-attribute`, async ({ request }) => {
        const sent = (await request.json()) as {
          hardAttribute: string | null
          nonDeterminingValues: string[]
        }
        setting = { ...setting, ...sent }
        return HttpResponse.json(setting)
      }),
    ]
  },
  /** The soft preferences of the room proposal; a save keeps the sent list. */
  roomProposalPreferences: (setting: RoomProposalPreferences = makeRoomProposalPreferences()) => [
    http.get(`${BASE}/room-proposal-preferences`, () => HttpResponse.json(setting)),
    http.put(`${BASE}/room-proposal-preferences`, async ({ request }) => {
      const { preferences } = (await request.json()) as Pick<RoomProposalPreferences, "preferences">
      return HttpResponse.json({ ...setting, preferences })
    }),
  ],
  evaluation: () => {
    let mode: "automatic" | "manual" = "automatic"
    return [
      ...accommodationHandlers.roomProposalPreferences(),
      http.get(`${BASE}/evaluation-mode`, () => HttpResponse.json({ mode })),
      http.get(`${BASE}/hard-attribute`, () => HttpResponse.json(makeHardAttributeSetting())),
      http.put(`${BASE}/hard-attribute`, async ({ request }) => {
        const { hardAttribute } = (await request.json()) as { hardAttribute: string | null }
        return HttpResponse.json(makeHardAttributeSetting(hardAttribute))
      }),
      http.put(`${BASE}/evaluation-mode`, async ({ request }) => {
        mode = ((await request.json()) as { mode: "automatic" | "manual" }).mode
        return HttpResponse.json({ mode })
      }),
      http.get(`${BASE}/terms/:termId/evaluation`, () => HttpResponse.json(makeTermEvaluation())),
      http.post(`${BASE}/terms/:termId/evaluation`, () =>
        HttpResponse.json(makeTermEvaluation({ status: "running" }), { status: 202 }),
      ),
      http.post(`${BASE}/terms/:termId/confirmations`, () =>
        HttpResponse.json({ confirmed: [], isReplay: false }),
      ),
      http.post(`${BASE}/terms/:termId/registrations/:registrationId/decision`, () =>
        HttpResponse.json({ status: "confirmed" }),
      ),
      ...accommodationHandlers.termRuns(makeRuns()),
      http.get(`${BASE}/terms/:termId/order/moves`, () => HttpResponse.json(makeMoves())),
      http.post(`${BASE}/terms/:termId/order/moves`, () =>
        HttpResponse.json(makeTermEvaluation({ status: "stale" })),
      ),
      http.get(`${BASE}/runs/:runId`, () => HttpResponse.json(makeRunEvidence())),
      http.get(REGISTRATION, () => HttpResponse.json(makeRegistrationAccommodation())),
      http.put(`${REGISTRATION}/determination`, () =>
        HttpResponse.json(makeRegistrationAccommodation()),
      ),
    ]
  },
  /** The room proposal of the term, changed for one story (stale, failed…). */
  termRoomProposal: (proposal: TermRoomProposalData) => [
    http.get(`${BASE}/terms/:termId/room-proposal`, () => HttpResponse.json(proposal)),
  ],
  /** The usable roommate wishes of the term, changed for one story. */
  termWishes: (wishes: TermWishes) => [
    http.get(`${BASE}/terms/:termId/roommate-wishes`, () => HttpResponse.json(wishes)),
  ],
  /** The room proposal mode and the proposal of a term. */
  roomProposal: () => {
    let mode: "automatic" | "manual" = "manual"
    return [
      http.get(`${BASE}/room-proposal-mode`, () => HttpResponse.json({ mode })),
      http.put(`${BASE}/room-proposal-mode`, async ({ request }) => {
        mode = ((await request.json()) as { mode: "automatic" | "manual" }).mode
        return HttpResponse.json({ mode })
      }),
      http.get(`${BASE}/terms/:termId/room-proposal`, () =>
        HttpResponse.json(makeTermRoomProposal()),
      ),
      http.post(`${BASE}/terms/:termId/room-proposal`, () =>
        HttpResponse.json(makeTermRoomProposal("running"), { status: 202 }),
      ),
      // Přání na spolubydlící of a term, with their saved state.
      http.get(`${BASE}/terms/:termId/roommate-wishes`, () => HttpResponse.json(makeTermWishes())),
      // "Použít návrh".
      http.post(`${BASE}/terms/:termId/room-proposal/apply`, () =>
        HttpResponse.json({ added: 2, moved: 1, removed: 1, layoutVersion: 5 }),
      ),
    ]
  },
}
