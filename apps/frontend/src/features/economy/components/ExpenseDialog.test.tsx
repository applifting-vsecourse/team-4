import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, expect, it, vi } from "vitest"

import { ExpenseDialog } from "@/features/economy/components/ExpenseDialog"

type Options = { json: { submissionKey: string; amountMinor: number } }

const { post, FakeHttpError } = vi.hoisted(() => {
  class FakeHttpError extends Error {
    constructor(
      public response: { status: number },
      public data: unknown,
    ) {
      super("http")
    }
  }
  return { post: vi.fn<(path: string, options: Options) => unknown>(), FakeHttpError }
})

vi.mock("@/lib/api-client", () => ({ api: { post }, HTTPError: FakeHttpError }))
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }))

beforeEach(() => post.mockReset())

it("sends a corrected retry of an unknown result under the same key", async () => {
  post.mockImplementationOnce(() => {
    throw new TypeError("Failed to fetch")
  })
  post.mockImplementationOnce(() => {
    throw new FakeHttpError({ status: 409 }, { code: "submission_key_reused", message: "klíč" })
  })
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ExpenseDialog
        organizationId="org"
        eventId="event"
        onClose={vi.fn()}
      />
    </QueryClientProvider>,
  )

  await user.type(screen.getByLabelText("Název"), "Doprava")
  await user.type(screen.getByLabelText("Částka (Kč)"), "500")
  const save = screen.getByRole("button", { name: "Uložit výdaj" })
  await user.click(save)
  await screen.findByText(/Nevíme, jestli se změna uložila/)
  await user.type(screen.getByLabelText("Poznámka (nepovinná)"), "hotově")
  await user.click(save)

  expect(await screen.findByText(/uložil už napoprvé s původními údaji/)).toBeInTheDocument()
  const [first, second] = post.mock.calls.map(([, options]) => options.json)
  expect(second?.submissionKey).toBe(first?.submissionKey)
})

it("stays open until the save is answered, so a failure is never missed", async () => {
  let fail: (error: unknown) => void = () => undefined
  post.mockReturnValue({ json: () => new Promise((_, reject) => (fail = reject)) })
  const close = vi.fn()
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ExpenseDialog
        organizationId="org"
        eventId="event"
        onClose={close}
      />
    </QueryClientProvider>,
  )
  await user.type(screen.getByLabelText("Název"), "Doprava")
  await user.type(screen.getByLabelText("Částka (Kč)"), "500")
  await user.click(screen.getByRole("button", { name: "Uložit výdaj" }))

  await user.keyboard("{Escape}")
  expect(screen.getByRole("button", { name: "Zrušit" })).toBeDisabled()
  expect(close).not.toHaveBeenCalled()

  fail(new FakeHttpError({ status: 500 }, {}))
  expect(await screen.findByText(/Nevíme, jestli se změna uložila/)).toBeInTheDocument()
  await user.click(screen.getByRole("button", { name: "Zrušit" }))
  expect(close).toHaveBeenCalledOnce()
})
