import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { TooltipProvider } from "@/components/ui/tooltip"

import { transportKeys } from "@/features/transport/api/transportQueryOptions"
import type { EventTransport, TripDirection } from "@/features/transport/api/transportSchemas"
import { TransportSection } from "@/features/transport/components/TransportSection"
import { EVENT_TRANSPORT } from "@/features/transport/fixtures/transport"

const { get, put, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("@/lib/api-client", () => ({ api: { get, put }, HTTPError: class extends Error {} }))
vi.mock("sonner", () => ({ toast: { error: toastError } }))
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<object>()),
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}))

const key = transportKeys.event("org", "event")
const [term] = EVENT_TRANSPORT.terms
const eliska = { ...term!.there.travellers[0]!, isBoarded: false }

/** Eliška travels both ways by the shared transport and has boarded neither. */
const bothWays: EventTransport = {
  terms: [
    {
      ...term!,
      there: { ...term!.there, shared: 1, travellers: [eliska] },
      back: { ...term!.back, shared: 1, travellers: [eliska] },
    },
  ],
}

/** Her boarding there is being saved when the organizer opens the way back. */
async function switchDirectionWhileSaving() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(key, bothWays)
  let resolve: (value: unknown) => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  put.mockReturnValue({
    json: () =>
      new Promise((onResolve, onReject) => {
        resolve = onResolve
        reject = onReject
      }),
  })
  const section = (direction: TripDirection) => (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <TransportSection
          organizationId="org"
          eventId="event"
          termId={term!.id}
          direction={direction}
          onSelectDirection={vi.fn()}
        />
      </TooltipProvider>
    </QueryClientProvider>
  )
  const { rerender } = render(section("there"))
  await userEvent.click(screen.getByRole("checkbox"))
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(expect.stringContaining("/there/"), expect.anything()),
  )
  rerender(section("back"))
  return {
    boarded: () => {
      const trips = client.getQueryData<EventTransport>(key)!.terms[0]!
      return {
        there: trips.there.travellers[0]!.isBoarded,
        back: trips.back.travellers[0]!.isBoarded,
      }
    },
    answer: () => act(async () => Promise.resolve(resolve({ isBoarded: true }))),
    fail: () => act(async () => Promise.resolve(reject(new Error("network")))),
  }
}

beforeEach(() => {
  get.mockReset()
  put.mockReset()
  toastError.mockReset()
})

describe("TransportSection", () => {
  it("marks the journey that was ticked when the direction was switched meanwhile", async () => {
    const { boarded, answer } = await switchDirectionWhileSaving()
    // The save belongs to the other journey: this one can be ticked.
    expect(screen.getByRole("checkbox")).toBeEnabled()

    await answer()

    await waitFor(() => expect(boarded()).toEqual({ there: true, back: false }))
    expect(screen.getByRole("checkbox")).not.toBeChecked()
  })

  it("reports a failed save after the switch without marking the other journey", async () => {
    const { boarded, fail } = await switchDirectionWhileSaving()

    await fail()

    await waitFor(() => expect(toastError).toHaveBeenCalledOnce())
    expect(screen.getByRole("checkbox")).not.toBeInvalid()
    expect(boarded()).toEqual({ there: false, back: false })
  })

  it.each([
    { reload: "fails again", isBack: false },
    { reload: "succeeds", isBack: true },
  ])(
    "never shows a list that failed to refresh as current after a tick when its reload $reload",
    async ({ isBack }) => {
      const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
      })
      client.setQueryData(key, bothWays)
      const lost = { json: () => Promise.reject(new Error("network")) }
      get.mockReturnValue(lost)
      put.mockReturnValue({ json: () => Promise.resolve({ isBoarded: true }) })
      render(
        <QueryClientProvider client={client}>
          <TooltipProvider>
            <TransportSection
              organizationId="org"
              eventId="event"
              termId={term!.id}
              direction="there"
              onSelectDirection={vi.fn()}
            />
          </TooltipProvider>
        </QueryClientProvider>,
      )
      await act(() => client.refetchQueries({ queryKey: key }))
      expect(await screen.findByText("Aktualizace se nezdařila")).toBeInTheDocument()

      const fresh: EventTransport = {
        terms: [
          {
            ...bothWays.terms[0]!,
            there: {
              ...bothWays.terms[0]!.there,
              travellers: [{ ...eliska, isBoarded: true, note: "Čerstvá poznámka" }],
            },
          },
        ],
      }
      if (isBack) get.mockReturnValue({ json: () => Promise.resolve(fresh) })
      await userEvent.click(screen.getByRole("checkbox"))

      await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
      if (isBack) {
        expect(await screen.findByText("Čerstvá poznámka")).toBeInTheDocument()
        expect(screen.queryByText("Aktualizace se nezdařila")).not.toBeInTheDocument()
      } else {
        expect(await screen.findByText("Aktualizace se nezdařila")).toBeInTheDocument()
      }
      expect(screen.getByRole("checkbox")).toBeChecked()
    },
  )
})
