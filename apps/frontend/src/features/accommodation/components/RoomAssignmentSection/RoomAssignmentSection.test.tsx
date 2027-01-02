import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { TooltipProvider } from "@/components/ui/tooltip"

import { placementKeys } from "@/features/accommodation/api/placementQueryOptions"
import { termPlacementsSchema } from "@/features/accommodation/api/placementSchemas"
import { RoomAssignmentSection } from "@/features/accommodation/components/RoomAssignmentSection/RoomAssignmentSection"
import {
  TERM_NOT_SPLIT,
  TERM_PLACEMENTS,
  TERM_WITHOUT_PLACEMENTS,
} from "@/features/accommodation/fixtures/placements"

const { get, put, FakeHTTPError } = vi.hoisted(() => {
  class FakeHTTPError extends Error {
    constructor(
      public response: { status: number },
      public data: unknown,
    ) {
      super("HTTP error")
    }
  }
  return { get: vi.fn(), put: vi.fn(), FakeHTTPError }
})

vi.mock("@/lib/api-client", () => ({ api: { get, put }, HTTPError: FakeHTTPError }))

const FIRST = "0190c0de-0000-7000-8000-000000000101"
const SECOND = "0190c0de-0000-7000-8000-000000000102"
const firstKey = placementKeys.term("org", "event", FIRST)
const secondKey = placementKeys.term("org", "event", SECOND)
const firstPlacements = termPlacementsSchema.parse(TERM_PLACEMENTS)
const secondPlacements = termPlacementsSchema.parse(TERM_WITHOUT_PLACEMENTS)

/** Both terms are loaded; the lock of someone in the first one is on its way. */
async function switchTermWhileSaving() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(firstKey, firstPlacements)
  client.setQueryData(secondKey, secondPlacements)
  const section = (termId: string) => (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <RoomAssignmentSection
          organizationId="org"
          eventId="event"
          selectedTermId={termId}
        />
      </TooltipProvider>
    </QueryClientProvider>
  )
  let resolve: (value: unknown) => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  put.mockReturnValue({
    json: () =>
      new Promise((onResolve, onReject) => {
        resolve = onResolve
        reject = onReject
      }),
  })

  const { rerender } = render(section(FIRST))
  const placed = firstPlacements.people.find((person) => person.roomId !== null)
  const room = firstPlacements.rooms.find(({ id }) => id === placed?.roomId)
  await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${room?.label},`) }))
  await userEvent.click(screen.getByRole("button", { name: `Akce: ${placed?.name}` }))
  await userEvent.click(screen.getByRole("menuitem", { name: /^(Zamknout|Odemknout) umístění$/ }))
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(expect.stringContaining(FIRST), expect.anything()),
  )
  rerender(section(SECOND))

  return { client, answer: (value: unknown) => resolve(value), refuse: (e: unknown) => reject(e) }
}

beforeEach(() => {
  put.mockReset()
  get.mockReset()
  // The attribute labels and the publication are not what these tests check.
  get.mockReturnValue({ json: () => new Promise(() => undefined) })
})

describe("RoomAssignmentSection", () => {
  it("stores a save answered after the term was switched in the term it was made for", async () => {
    const { client, answer } = await switchTermWhileSaving()

    await act(async () => {
      answer(TERM_NOT_SPLIT)
      await Promise.resolve()
    })

    await waitFor(() =>
      expect(client.getQueryData(firstKey)).toEqual(termPlacementsSchema.parse(TERM_NOT_SPLIT)),
    )
    expect(client.getQueryData(secondKey)).toEqual(secondPlacements)
  })

  it("reloads the term of a refused save, not the one opened meanwhile", async () => {
    const { client, refuse } = await switchTermWhileSaving()

    await act(async () => {
      refuse(new FakeHTTPError({ status: 500 }, {}))
      await Promise.resolve()
    })

    await waitFor(() => expect(client.getQueryState(firstKey)?.isInvalidated).toBe(true))
    expect(client.getQueryState(secondKey)?.isInvalidated).toBe(false)
  })
})
