import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type ChangePreview } from "@/features/registrations/api/registrationChangeSchemas"
import { ChangeReviewDialog } from "@/features/registrations/components/ChangeReviewDialog/ChangeReviewDialog"

const { post, FakeHTTPError } = vi.hoisted(() => {
  class FakeHTTPError extends Error {
    constructor(
      public response: { status: number },
      public data: unknown,
    ) {
      super("HTTP error")
    }
  }
  return { post: vi.fn(), FakeHTTPError }
})

vi.mock("@/lib/api-client", () => ({ api: { post }, HTTPError: FakeHTTPError }))

const id = (n: number) => `0190c0de-0000-7000-8000-${String(n).padStart(12, "0")}`
const [REGISTRATION, T2, T3, CHANGE] = [id(1), id(102), id(103), id(900)]

const money = (dueMinor: number) => ({
  dueMinor,
  paidMinor: 480_000,
  balanceMinor: dueMinor - 480_000,
})

const preview = (overrides: Partial<ChangePreview> = {}): ChangePreview => ({
  version: 3,
  requiresApproval: false,
  kinds: ["move"],
  moves: [{ fromTermId: T2, toTermId: T3, resultStatus: "pending", requiresReleaseConsent: false }],
  summary: {
    values: [],
    answers: [],
    needs: null,
    health: null,
    terms: [
      {
        termId: T2,
        label: "Turnus 2",
        startDate: "2026-11-20",
        endDate: "2026-11-22",
        priceMinor: 240_000,
        original: "waitlisted",
        proposed: "cancelled",
      },
      {
        termId: T3,
        label: "Turnus 3",
        startDate: "2026-12-04",
        endDate: "2026-12-06",
        priceMinor: 290_000,
        original: null,
        proposed: "pending",
      },
    ],
    original: money(480_000),
    proposed: money(530_000),
  },
  ...overrides,
})

const answer = (value: unknown) => ({ json: () => Promise.resolve(value) })
const refuse = (status: number, data: unknown) => ({
  json: () => Promise.reject(new FakeHTTPError({ status }, data)),
})

const PROPOSAL = {
  moves: [{ fromTermId: T2, toTermId: T3, acceptRelease: false }],
  cancelledTermIds: [],
}

const CHANGE_RESULT = {
  id: CHANGE,
  registrationId: REGISTRATION,
  status: "applied",
  kinds: ["move"],
  createdAt: "2026-11-02T10:00:00.000Z",
  decidedAt: "2026-11-02T10:00:00.000Z",
  summary: preview().summary,
  isStale: false,
  participant: { firstName: "Jana", lastName: "Nováková", email: "jana@example.com" },
  author: { role: "participant" as const, name: null },
}

/** The preview call first, then whatever the test queues for the submit. */
const serve = (...submits: unknown[]) => {
  const queue = [...submits]
  post.mockImplementation((path: string) =>
    path.endsWith("/preview") ? answer(preview()) : (queue.shift() ?? answer(null)),
  )
}

const onClose = vi.fn()
const onDone = vi.fn()
const onReload = vi.fn()

function renderReview(proposal = PROPOSAL) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ChangeReviewDialog
        target={{ kind: "own", registrationId: REGISTRATION }}
        proposal={proposal}
        openedVersion={3}
        onClose={onClose}
        onDone={onDone}
        onReload={onReload}
      />
    </QueryClientProvider>,
  )
}

const submitted = () => post.mock.calls.find(([path]) => !String(path).endsWith("/preview"))

beforeEach(() => {
  post.mockReset()
  onClose.mockReset()
  onDone.mockReset()
  onReload.mockReset()
})

describe("ChangeReviewDialog", () => {
  it("shows the server's review and sends what was confirmed with its version", async () => {
    serve(answer({ outcome: "applied", change: CHANGE_RESULT }))
    renderReview()

    const confirm = await screen.findByRole("button", { name: "Potvrdit změnu" })
    expect(screen.getByText("Turnus 3")).toBeInTheDocument()
    expect(
      screen.getByText(/Storno poplatek a případnou vratku řeší organizátor/),
    ).toBeInTheDocument()
    await userEvent.click(confirm)

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(submitted()![1]).toEqual({
      json: { ...PROPOSAL, expectedVersion: 3, expectsApproval: false },
    })
  })

  it("offers a request instead of a change when the organizer must approve", async () => {
    post.mockImplementation((path: string) =>
      path.endsWith("/preview") ? answer(preview({ requiresApproval: true })) : answer(null),
    )
    renderReview()
    expect(
      await screen.findByRole("button", { name: "Odeslat žádost o schválení" }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Změnu musí schválit organizátor/)).toBeInTheDocument()
  })

  it("shows a failed submit with the way to retry, and nothing as done", async () => {
    serve(refuse(500, {}), answer({ outcome: "applied", change: CHANGE_RESULT }))
    renderReview()
    await userEvent.click(await screen.findByRole("button", { name: "Potvrdit změnu" }))

    expect(
      await screen.findByText("Změnu se nepodařilo odeslat. Zkuste to prosím znovu."),
    ).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole("button", { name: "Potvrdit změnu" }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
  })

  it("asks for a reload instead of sending a stale proposal again", async () => {
    serve(refuse(409, { code: "registration_stale", message: "Přihláška se mezitím změnila." }))
    renderReview()
    await userEvent.click(await screen.findByRole("button", { name: "Potvrdit změnu" }))

    await userEvent.click(await screen.findByRole("button", { name: "Načíst přihlášku znovu" }))
    expect(onReload).toHaveBeenCalled()
    expect(onDone).not.toHaveBeenCalled()
  })

  it("requires a new confirmation when approval became necessary meanwhile", async () => {
    serve(
      refuse(409, {
        code: "approval_changed",
        preview: preview({ requiresApproval: true }),
      }),
    )
    renderReview()
    await userEvent.click(await screen.findByRole("button", { name: "Potvrdit změnu" }))

    expect(await screen.findByText(/Mezitím začalo platit schvalování změn/)).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Odeslat žádost o schválení" })).toBeInTheDocument()
  })

  it("needs consent before a confirmed place is given up, and sends it (S3-01)", async () => {
    const releasing = preview({
      moves: [
        { fromTermId: T2, toTermId: T3, resultStatus: "pending", requiresReleaseConsent: true },
      ],
    })
    post.mockImplementation((path: string) =>
      path.endsWith("/preview")
        ? answer(releasing)
        : answer({ outcome: "applied", change: CHANGE_RESULT }),
    )
    renderReview()

    expect(
      await screen.findByText(/Přesunem přijdete o potvrzené místo v termínu Turnus 2/),
    ).toBeInTheDocument()
    expect(screen.getByText(/O účasti v termínu Turnus 3 rozhodne organizátor/)).toBeInTheDocument()
    const confirm = screen.getByRole("button", { name: "Potvrdit změnu" })
    expect(confirm).toBeDisabled()
    await userEvent.click(screen.getByRole("checkbox", { name: /Souhlasím/ }))
    await userEvent.click(confirm)

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const body = post.mock.lastCall?.[1] as { json: { moves: { acceptRelease: boolean }[] } }
    expect(body.json.moves[0]?.acceptRelease).toBe(true)
  })

  it("asks for consent again when the refreshed review gives up another place (S3-01)", async () => {
    const T1 = id(101)
    const releasing = preview({
      moves: [
        { fromTermId: T2, toTermId: T3, resultStatus: "pending", requiresReleaseConsent: true },
      ],
    })
    const both = preview({
      moves: [
        { fromTermId: T1, toTermId: T3, resultStatus: "pending", requiresReleaseConsent: true },
        { fromTermId: T2, toTermId: T3, resultStatus: "pending", requiresReleaseConsent: true },
      ],
      summary: {
        ...releasing.summary,
        terms: [
          { ...releasing.summary.terms[0]!, termId: T1, label: "Turnus 1" },
          ...releasing.summary.terms,
        ],
      },
    })
    post.mockImplementation((path: string) =>
      path.endsWith("/preview")
        ? answer(releasing)
        : refuse(409, { code: "release_consent_required", preview: both }),
    )
    renderReview()

    await userEvent.click(await screen.findByRole("checkbox", { name: /Souhlasím/ }))
    await userEvent.click(screen.getByRole("button", { name: "Potvrdit změnu" }))

    expect(
      await screen.findByText(/Přesunem přijdete o potvrzené místo v termínu Turnus 1, Turnus 2/),
    ).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: /Souhlasím/ })).not.toBeChecked()
    expect(screen.getByRole("button", { name: "Potvrdit změnu" })).toBeDisabled()
    expect(onDone).not.toHaveBeenCalled()
  })

  it("lets the participant go back when the review cannot be loaded", async () => {
    post.mockImplementation(() => refuse(500, {}))
    renderReview()
    expect(
      await screen.findByText("Kontrolu změn se nepodařilo načíst. Zkuste to prosím znovu."),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Zpět k úpravám" }))
    expect(onClose).toHaveBeenCalled()
  })
})
