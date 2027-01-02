import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { eventKeys } from "@/features/events/api/eventQueryOptions"
import type { EventInput } from "@/features/events/api/eventSchemas"
import { useCreateEvent } from "@/features/events/hooks/useEventMutations"

const { post, put } = vi.hoisted(() => ({ post: vi.fn(), put: vi.fn() }))

vi.mock("@/lib/api-client", () => ({ api: { post, put }, HTTPError: class extends Error {} }))

const ID = "0190c0de-0000-7000-8000-000000000001"
const submissionKey = "0190c0de-0000-7000-8000-000000000002"
const FIRST: EventInput = { name: "Původní název", location: "Brno", description: "Tábor" }
const CORRECTED: EventInput = { ...FIRST, name: "Opravený název" }

const stored = (input: EventInput) => ({
  ...input,
  id: ID,
  status: "draft",
  isLocked: false,
  terms: [],
  paymentSettings: null,
  changeApprovalDays: null,
  publicId: "abc",
  isPublished: false,
  conditions: "",
  contact: null,
  photos: [],
  openingBlockers: [],
})
const answer = (value: unknown) => ({ json: () => Promise.resolve(value) })
const lost = () => ({ json: () => Promise.reject(new TypeError("Failed to fetch")) })

function renderCreate() {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { result } = renderHook(() => useCreateEvent("org"), { wrapper })
  const create = (input: EventInput) =>
    act(() => result.current.mutateAsync({ ...input, submissionKey }))
  return { client, create }
}

beforeEach(() => {
  post.mockReset()
  put.mockReset()
})

describe("useCreateEvent", () => {
  it("creates an event in one request", async () => {
    post.mockReturnValue(answer(stored(FIRST)))
    const { create } = renderCreate()

    expect((await create(FIRST)).name).toBe(FIRST.name)
    expect(post).toHaveBeenCalledWith("organizations/org/events", {
      json: { ...FIRST, submissionKey },
    })
    expect(put).not.toHaveBeenCalled()
  })

  it("saves what was corrected after a lost answer to the event already created", async () => {
    post.mockReturnValueOnce(lost()).mockReturnValueOnce(answer(stored(FIRST)))
    put.mockReturnValue(answer(stored(CORRECTED)))
    const { client, create } = renderCreate()

    await expect(create(FIRST)).rejects.toThrow("Failed to fetch")
    const event = await create(CORRECTED)

    expect(put).toHaveBeenCalledWith(`organizations/org/events/${ID}`, { json: CORRECTED })
    expect(event).toMatchObject({ id: ID, name: CORRECTED.name })
    expect(client.getQueryData(eventKeys.detail("org", ID))).toEqual(event)
  })

  it("is no success while the correction is not saved, and a retry saves it", async () => {
    post.mockReturnValue(answer(stored(FIRST)))
    put.mockReturnValueOnce(lost()).mockReturnValueOnce(answer(stored(CORRECTED)))
    const { create } = renderCreate()

    await expect(create(CORRECTED)).rejects.toThrow("Failed to fetch")
    expect((await create(CORRECTED)).name).toBe(CORRECTED.name)
  })
})
