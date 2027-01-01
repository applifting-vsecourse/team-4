import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type ParticipantRegistrationDetail as DetailData } from "@/features/registrations/api/participantRegistrationSchemas"
import { NO_NEEDS } from "@/features/registrations/api/registrationSchemas"
import { ParticipantRegistrationDetail } from "@/features/registrations/components/ParticipantRegistrationDetail/ParticipantRegistrationDetail"

const { get, FakeHTTPError, toastSuccess, toastError } = vi.hoisted(() => {
  class FakeHTTPError extends Error {
    constructor(
      public response: { status: number },
      public data: unknown,
    ) {
      super("HTTP error")
    }
  }
  return {
    get: vi.fn(),
    FakeHTTPError,
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
  }
})

vi.mock("@/lib/api-client", () => ({
  api: { get: (...args: unknown[]) => get(...args) as unknown },
  HTTPError: FakeHTTPError,
}))

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}))

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
  createLink:
    (Anchor: React.ComponentType<React.AnchorHTMLAttributes<HTMLAnchorElement>>) =>
    ({ children, to }: { children: React.ReactNode; to: string }) => (
      <Anchor href={to}>{children}</Anchor>
    ),
  // Opened without a hash: no section to scroll to.
  useRouterState: ({ select }: { select: (state: { location: { hash: string } }) => unknown }) =>
    select({ location: { hash: "" } }),
}))

const REGISTRATION: DetailData = {
  id: "0190c0de-0000-7000-8000-0000000000a1",
  receivedAt: "2026-10-10T07:31:05.000Z",
  event: { name: "Letní tábor Jizerka 2026", location: "Tábořiště Jizerka, Kořenov" },
  terms: [
    {
      termId: "0190c0de-0000-7000-8000-000000000001",
      label: "1. turnus",
      startDate: "2027-07-06",
      endDate: "2027-07-12",
      priceMinor: 450_000,
      status: "confirmed",
    },
    {
      termId: "0190c0de-0000-7000-8000-000000000002",
      label: "2. turnus",
      startDate: "2027-07-13",
      endDate: "2027-07-19",
      priceMinor: 450_000,
      status: "waitlisted",
    },
  ],
  selectedPriceMinor: 900_000,
  amountDueMinor: 450_000,
  paidMinor: 200_000,
  balanceMinor: 250_000,
  paymentInstructions: {
    amountMinor: 250_000,
    variableSymbol: "2610190042",
    account: { prefix: null, number: "2501234567", bankCode: "2010" },
    reminderAt: "2027-06-28T08:00:00.000Z",
  },
  paymentLinkToken: "b".repeat(64),
  refunds: [],
  refundedMinor: 0,
  payments: [
    {
      id: "0190c0de-0000-7000-8000-0000000000b1",
      receivedOn: "2026-10-15",
      amountMinor: 200_000,
      source: "organizer",
    },
  ],
  contact: {
    firstName: "Jana",
    lastName: "Nováková",
    email: "jana@example.com",
    phone: "+420604123456",
    gender: null,
    genderOther: null,
  },
  version: 0,
  needs: NO_NEEDS,
  isCancelled: false,
  canChange: true,
  availableTerms: [],
  questions: [],
  questionsVersion: "q-none",
  isGenderRequired: false,
  answers: [],
  missingAnswers: [],
}

const respondWith = (body: unknown) => ({ json: () => Promise.resolve(body) })
const failWith = (status: number) => ({
  json: () => Promise.reject(new FakeHTTPError({ status }, { statusCode: status })),
})
// The changes of the registration are read next to it.
const serve = (detail: unknown) =>
  get.mockImplementation((url: string) =>
    url.endsWith("/changes") ? respondWith({ changes: [] }) : detail,
  )
const plain = (text: string | null | undefined) => text?.replace(/\u00a0/g, " ")

function renderDetail() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ParticipantRegistrationDetail
        registrationId={REGISTRATION.id}
        sessionEnded={<p>Přihlášení vypršelo.</p>}
        activeTab="payments"
        onTabChange={vi.fn()}
        onProgrammeTermChange={vi.fn()}
      />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  get.mockReset()
  toastSuccess.mockReset()
  toastError.mockReset()
})

describe("ParticipantRegistrationDetail", () => {
  it("shows the event, payment details and a separate, open payment history", async () => {
    serve(respondWith(REGISTRATION))
    renderDetail()

    expect(
      await screen.findByRole("heading", { name: "Letní tábor Jizerka 2026" }),
    ).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith(`participant/registrations/${REGISTRATION.id}`)
    expect(screen.getByText("Tábořiště Jizerka, Kořenov")).toBeInTheDocument()
    expect(screen.getByText("Potvrzeno")).toBeInTheDocument()
    expect(screen.getByText("Náhradník")).toBeInTheDocument()

    const payment = screen.getByRole("region", { name: "Platba" })
    expect(payment).toHaveTextContent("Zbývá zaplatit")
    expect(payment).toHaveTextContent("2 500 Kč")
    expect(payment).toHaveTextContent("Zaplaceno 2 000 Kč z 4 500 Kč za potvrzené termíny.")
    expect(within(payment).getByRole("link", { name: "Otevřít platbu" })).toBeInTheDocument()
    expect(within(payment).queryByText("K doplacení")).not.toBeInTheDocument()
    expect(screen.queryByText("9 000 Kč")).not.toBeInTheDocument()

    const value = (label: string) =>
      plain(within(payment).getByText(label, { selector: "dt" }).nextElementSibling?.textContent)
    // The short status under the header offers the way to the payment details.
    const status = screen.getByRole("region", { name: "Stav platby" })
    expect(within(status).getByText("Zbývá zaplatit")).toBeInTheDocument()
    expect(within(status).getByText("2 500 Kč")).toBeInTheDocument()
    expect(within(status).getByRole("link", { name: "Platební údaje" })).toBeInTheDocument()
    expect(value("Číslo účtu")).toBe("2501234567/2010")
    expect(value("Variabilní symbol")).toBe("2610190042")
    expect(value("Datum připomenutí platby")).toBe("28. 6. 2027")
    const historyTitle = screen.getByText("Přijaté platby", {
      selector: '[data-slot="card-title"]',
    })
    expect(historyTitle).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Přijaté platby" })).not.toBeInTheDocument()
    expect(
      within(payment).queryByRole("button", { name: "Platební údaje" }),
    ).not.toBeInTheDocument()
    expect(within(payment).queryByText(/\/platba\//)).not.toBeInTheDocument()

    expect(screen.getByText("15. 10. 2026")).toBeInTheDocument()
    const history = within(payment).getByRole("list")
    expect(plain(within(history).getByText(/2\s000/).textContent)).toBe("2 000 Kč")
    expect(history.closest("[data-slot=card]")).toBe(historyTitle.closest("[data-slot=card]"))

    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    fireEvent.click(screen.getByRole("button", { name: "Zkopírovat číslo účtu" }))
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith("2501234567/2010"))
    expect(toastSuccess).toHaveBeenCalledWith("Číslo účtu bylo zkopírováno.")
    fireEvent.click(screen.getByRole("button", { name: "Zkopírovat variabilní symbol" }))
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith("2610190042"))
    expect(toastSuccess).toHaveBeenCalledWith("Variabilní symbol byl zkopírován.")
  })

  it("reports clipboard failures without claiming the value was copied", async () => {
    serve(respondWith(REGISTRATION))
    renderDetail()
    await screen.findByText("Letní tábor Jizerka 2026")
    const writeText = vi.fn().mockRejectedValue(new Error("clipboard denied"))
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    fireEvent.click(screen.getByRole("button", { name: "Zkopírovat variabilní symbol" }))
    await vi.waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Variabilní symbol se nepodařilo zkopírovat."),
    )
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it("says no payment has been recorded yet", async () => {
    serve(respondWith({ ...REGISTRATION, payments: [], paidMinor: 0 }))
    renderDetail()
    expect(await screen.findByText("Zatím nebyla zaznamenána žádná platba.")).toBeInTheDocument()
  })

  it("stops asking for payment once settled", async () => {
    serve(
      respondWith({
        ...REGISTRATION,
        paidMinor: 450_000,
        balanceMinor: 0,
        paymentInstructions: null,
      }),
    )
    renderDetail()
    await screen.findByText("Vše zaplaceno")
    expect(screen.queryByText("Variabilní symbol")).not.toBeInTheDocument()
    expect(screen.queryByText("Datum připomenutí platby")).not.toBeInTheDocument()
  })

  it("offers the way back without revealing anything for an unavailable registration", async () => {
    serve(failWith(404))
    renderDetail()
    expect(await screen.findByText("Záznam není dostupný")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Zpět na moje přihlášky" })).toHaveAttribute(
      "href",
      "/my-registrations",
    )
  })

  it("asks for a new link when the session has ended", async () => {
    serve(failWith(401))
    renderDetail()
    expect(await screen.findByText("Přihlášení vypršelo.")).toBeInTheDocument()
  })

  it("never shows a failed first load as an empty detail", async () => {
    serve(failWith(500))
    renderDetail()
    expect(await screen.findByText("Data se nepodařilo načíst")).toBeInTheDocument()
    expect(screen.queryByText("Termíny")).not.toBeInTheDocument()
  })
})
