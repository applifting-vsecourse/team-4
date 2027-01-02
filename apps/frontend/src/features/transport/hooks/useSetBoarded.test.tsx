import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { transportKeys } from "@/features/transport/api/transportQueryOptions"
import type { EventTransport } from "@/features/transport/api/transportSchemas"
import { EVENT_TRANSPORT } from "@/features/transport/fixtures/transport"
import { useSetBoarded } from "@/features/transport/hooks/useSetBoarded"

const { put } = vi.hoisted(() => ({ put: vi.fn() }))

vi.mock("@/lib/api-client", () => ({
  api: { put: (...args: unknown[]) => put(...args) as unknown },
  HTTPError: class extends Error {},
}))

const [turnus1] = EVENT_TRANSPORT.terms
const tomas = turnus1!.there.travellers[2]!.registrationId
const key = transportKeys.event("org", "event")
const boarding = {
  termId: turnus1!.id,
  direction: "there" as const,
  date: turnus1!.there.date,
  registrationId: tomas,
}

const isTomasBoarded = (client: QueryClient) =>
  client
    .getQueryData<EventTransport>(key)!
    .terms[0]!.there.travellers.find((traveller) => traveller.registrationId === tomas)!.isBoarded

beforeEach(() => {
  put.mockReset()
  put.mockReturnValue({ json: () => Promise.resolve({ isBoarded: true }) })
})

describe("useSetBoarded", () => {
  it("keeps a saved mark when a reload that started before it answers later", async () => {
    const client = new QueryClient()
    client.setQueryData(key, EVENT_TRANSPORT, { updatedAt: 1_000 })
    let answerStale: ((transport: EventTransport) => void) | undefined
    void client.prefetchQuery({
      queryKey: key,
      queryFn: () =>
        new Promise<EventTransport>((resolve) => {
          answerStale = resolve
        }),
    })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useSetBoarded("org", "event"), { wrapper })

    await act(() => result.current.mutateAsync({ boarding, isBoarded: true }))
    await act(async () => {
      answerStale?.(EVENT_TRANSPORT)
      await Promise.resolve()
    })

    expect(put).toHaveBeenCalledWith(
      `organizations/org/events/event/transport/terms/${turnus1!.id}/there/travellers/${tomas}/boarding`,
      { json: { date: turnus1!.there.date, isBoarded: true } },
    )
    expect(isTomasBoarded(client)).toBe(true)
    // The printout dates the list by its last load, which a mark does not move.
    expect(client.getQueryState(key)!.dataUpdatedAt).toBe(1_000)
  })
})
