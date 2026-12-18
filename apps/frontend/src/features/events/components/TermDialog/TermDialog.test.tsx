import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { Button } from "@/components/ui/button"

import { type EventTerm } from "@/features/events/api/eventSchemas"
import { TermDialog } from "@/features/events/components/TermDialog/TermDialog"

const { put, FakeHttpError } = vi.hoisted(() => {
  class FakeHttpError extends Error {
    response: { status: number }
    data: unknown
    constructor(status: number, data: unknown) {
      super("http")
      this.response = { status }
      this.data = data
    }
  }
  return { put: vi.fn(), FakeHttpError }
})

vi.mock("@/lib/api-client", () => ({ api: { put }, HTTPError: FakeHttpError }))
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }))

const OVERLAP = "Překrývá se s termínem „2. turnus“."

const TERM: EventTerm = {
  id: "0190c0de-0000-7000-8000-0000000000c1",
  label: "1. turnus",
  startDate: "2027-07-01",
  endDate: "2027-07-07",
  priceMinor: 790_000,
  capacity: 0,
  programmeItemCount: 0,
}

// Thrown before any await, so the dialog drops the old refusal and sets the
// new one in the same render.
const refuseOverlap = () => {
  throw new FakeHttpError(409, { code: "term_overlap", field: "startDate", message: OVERLAP })
}

async function openDialog() {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TermDialog
        organizationId="org"
        eventId="event"
        term={TERM}
        trigger={<Button>Upravit termín</Button>}
      />
    </QueryClientProvider>,
  )
  await user.click(screen.getByRole("button", { name: "Upravit termín" }))
  await user.type(screen.getByLabelText("Označení"), " A")
  return user
}

const save = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Uložit termín" }))

beforeEach(() => {
  put.mockReset()
})

describe("TermDialog", () => {
  it("shows and focuses an overlap again when the server repeats it", async () => {
    put.mockImplementation(refuseOverlap)
    const user = await openDialog()

    await save(user)
    expect(await screen.findByText(OVERLAP)).toBeInTheDocument()
    expect(screen.getByLabelText("Začátek")).toHaveFocus()

    await save(user)
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2))
    expect(await screen.findByText(OVERLAP)).toBeInTheDocument()
    expect(screen.getByLabelText("Začátek")).toHaveFocus()
    expect(screen.getByLabelText("Označení")).toHaveValue("1. turnus A")
  })
})
