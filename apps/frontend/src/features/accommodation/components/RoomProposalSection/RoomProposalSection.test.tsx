import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { roomProposalKeys } from "@/features/accommodation/api/roomProposalQueryOptions"
import { RoomProposalSection } from "@/features/accommodation/components/RoomProposalSection/RoomProposalSection"
import { EVALUATED_TERM } from "@/features/accommodation/fixtures/evaluation"
import { makeTermRoomProposal } from "@/features/accommodation/fixtures/roomProposal"

const { get, post, FakeHTTPError } = vi.hoisted(() => {
  class FakeHTTPError extends Error {
    constructor(
      public response: { status: number },
      public data: unknown,
    ) {
      super("HTTP error")
    }
  }
  return { get: vi.fn(), post: vi.fn(), FakeHTTPError }
})

vi.mock("@/lib/api-client", () => ({ api: { get, post }, HTTPError: FakeHTTPError }))

const answer = (value: unknown) => ({ json: () => Promise.resolve(value) })
const refuse = (status: number) => ({
  json: () => Promise.reject(new FakeHTTPError({ status }, {})),
})

function renderSection(terms = [EVALUATED_TERM]) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RoomProposalSection
        organizationId="org"
        eventId="event"
        terms={terms}
        termId={terms[0]?.id ?? ""}
      />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  get.mockReset()
  post.mockReset()
})

describe("RoomProposalSection", () => {
  it("shows the rooms of the proposal and who has no room, with the reason", async () => {
    get.mockReturnValue(answer(makeTermRoomProposal("current")))
    renderSection()

    const buk = await screen.findByRole("region", { name: "Pokoj Chata Buk" })
    expect(within(buk).getByText("Jan Dvořák")).toBeInTheDocument()
    expect(within(buk).getByText("3 / 3")).toBeInTheDocument()
    const unplaced = screen.getByRole("region", { name: "Bez pokoje v návrhu" })
    expect(within(unplaced).getByText("Tomáš Král")).toBeInTheDocument()
    expect(screen.getByText("Návrh připraven")).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith(
      `organizations/org/events/event/accommodation/terms/${EVALUATED_TERM.id}/room-proposal`,
    )
  })

  it("queues a proposal and reads as running", async () => {
    get.mockReturnValue(answer(makeTermRoomProposal("none")))
    post.mockReturnValue(answer(makeTermRoomProposal("running")))
    renderSection()

    expect(await screen.findByText("Termín zatím nemá návrh pokojů")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Navrhnout pokoje" }))

    expect(await screen.findByRole("button", { name: "Navrhuje se…" })).toBeDisabled()
    expect(post).toHaveBeenCalledWith(
      `organizations/org/events/event/accommodation/terms/${EVALUATED_TERM.id}/room-proposal`,
    )
  })

  it("stores a request answered after the term was switched in the term it was made for", async () => {
    const other = {
      ...EVALUATED_TERM,
      id: "0190c0de-0000-7000-8000-000000000102",
      label: "Turnus 2",
    }
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    const none = makeTermRoomProposal("none")
    const keyOf = (termId: string) => roomProposalKeys.term("org", "event", termId)
    client.setQueryData(keyOf(EVALUATED_TERM.id), none)
    client.setQueryData(keyOf(other.id), none)
    let resolve: (value: unknown) => void = () => undefined
    post.mockReturnValue({
      json: () =>
        new Promise((onResolve) => {
          resolve = onResolve
        }),
    })
    get.mockReturnValue({ json: () => new Promise(() => undefined) })
    const section = (termId: string) => (
      <QueryClientProvider client={client}>
        <RoomProposalSection
          organizationId="org"
          eventId="event"
          terms={[EVALUATED_TERM, other]}
          termId={termId}
        />
      </QueryClientProvider>
    )

    const { rerender } = render(section(EVALUATED_TERM.id))
    await userEvent.click(screen.getByRole("button", { name: "Navrhnout pokoje" }))
    await waitFor(() => expect(post).toHaveBeenCalledOnce())
    rerender(section(other.id))
    resolve(makeTermRoomProposal("running"))

    await waitFor(() =>
      expect(client.getQueryData(keyOf(EVALUATED_TERM.id))).toMatchObject({ status: "running" }),
    )
    expect(client.getQueryData(keyOf(other.id))).toEqual(none)
  })

  it("keeps the last finished proposal after a failed one and offers a retry", async () => {
    get.mockReturnValue(answer(makeTermRoomProposal("failed")))
    renderSection()

    expect(await screen.findByText(/Návrh pokojů se nezdařil/)).toBeInTheDocument()
    expect(screen.getByText("Níže je poslední dokončený návrh.")).toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Pokoj Chata Buk" })).toBeInTheDocument()
  })

  it("says the last finished proposal is out of date when a later one failed", async () => {
    get.mockReturnValue(answer(makeTermRoomProposal("failedStale")))
    renderSection()

    expect(
      await screen.findByText("Níže je poslední dokončený návrh; podklady se od něj změnily."),
    ).toBeInTheDocument()
    expect(screen.queryByText("Nové umístění")).not.toBeInTheDocument()
    expect(screen.queryByText(/Oproti uloženému rozdělení/)).not.toBeInTheDocument()
  })

  it("shows nothing usable after a timeout without an earlier proposal", async () => {
    get.mockReturnValue(answer(makeTermRoomProposal("timeout")))
    renderSection()

    expect(await screen.findByText(/nedoběhl v časovém limitu/)).toBeInTheDocument()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
  })

  it("lists lock conflicts apart from the people without a room", async () => {
    get.mockReturnValue(answer(makeTermRoomProposal("withSaved")))
    renderSection()

    const conflicts = await screen.findByRole("region", { name: "Konflikty zámků" })
    expect(within(conflicts).getByText("Eliška Malá")).toBeInTheDocument()
    expect(
      within(conflicts).getByText("Zámek do nedostupného pokoje Chata Lípa"),
    ).toBeInTheDocument()
    const unplaced = screen.getByRole("region", { name: "Bez pokoje v návrhu" })
    expect(within(unplaced).queryByText("Eliška Malá")).not.toBeInTheDocument()
    expect(within(unplaced).getByText("Odebrání z Chata Buk")).toBeInTheDocument()
  })

  it("shows unplaced participants and their reasons when the term has no room", async () => {
    get.mockReturnValue(answer(makeTermRoomProposal("noRooms")))
    renderSection()

    expect(await screen.findByText("Termín nemá dostupný pokoj")).toBeInTheDocument()
    const unplaced = screen.getByRole("region", { name: "Bez pokoje v návrhu" })
    expect(within(unplaced).getByText("Tomáš Král")).toBeInTheDocument()
    expect(within(unplaced).getAllByText("Termín nemá dostupný pokoj.")).toHaveLength(8)
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
  })

  it("says when proposing could not start, and keeps the shown proposal", async () => {
    get.mockReturnValue(answer(makeTermRoomProposal("current")))
    post.mockReturnValue(refuse(500))
    renderSection()

    await userEvent.click(await screen.findByRole("button", { name: "Navrhnout pokoje" }))

    expect(await screen.findByText("Návrh pokojů se nepodařilo spustit")).toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Pokoj Chata Buk" })).toBeInTheDocument()
  })

  it("shows an empty state without confirmed participants", async () => {
    get.mockReturnValue(answer(makeTermRoomProposal("empty")))
    renderSection()

    expect(await screen.findByText("V termínu nejsou potvrzení účastníci")).toBeInTheDocument()
  })

  it("offers a reload when the term cannot be read", async () => {
    get.mockReturnValueOnce(refuse(500)).mockReturnValue(answer(makeTermRoomProposal("current")))
    renderSection()

    await userEvent.click(await screen.findByRole("button", { name: /Zkusit znovu/ }))

    await waitFor(() =>
      expect(screen.getByRole("region", { name: "Pokoj Chata Buk" })).toBeInTheDocument(),
    )
  })

  it("shows an empty state for an event without terms", () => {
    renderSection([])
    expect(screen.getByText("Akce zatím nemá žádný termín")).toBeInTheDocument()
  })
})
