import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { TooltipProvider } from "@/components/ui/tooltip"

import {
  EventOverviewSummary,
  type OverviewTab,
} from "@/features/registrations/components/EventOverviewSummary/EventOverviewSummary"
import {
  makeRegistrationList,
  makeRegistrationSummary,
  TERM_JULY,
} from "@/features/registrations/fixtures/registrations"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock("@/lib/api-client", () => ({ api: { get } }))
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
  useNavigate: () => vi.fn(),
  useRouter: () => undefined,
}))

const TERMS = [
  {
    id: TERM_JULY.termId,
    label: "Turnus 1",
    startDate: TERM_JULY.startDate,
    endDate: TERM_JULY.endDate,
    capacity: 10,
  },
]

function renderSummary({
  tab = "summary",
  onTabChange = vi.fn(),
}: { tab?: OverviewTab; onTabChange?: (tab: OverviewTab) => void } = {}) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TooltipProvider>
        <EventOverviewSummary
          organizationId="org"
          eventId="event"
          terms={TERMS}
          placed={{ placed: 0, isLoading: false, hasFailed: false }}
          tab={tab}
          onTabChange={onTabChange}
          tips={<p>Obsah tipů</p>}
          accommodationCard={null}
          programmeCard={null}
          mealsCard={null}
        />
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

const ONE_REGISTRATION = makeRegistrationList([makeRegistrationSummary()])

describe("EventOverviewSummary", () => {
  beforeEach(() => get.mockReset())

  it("shows a loading state, not zeros, while the data loads", () => {
    get.mockReturnValue({ json: () => new Promise(() => undefined) })
    renderSummary()
    expect(screen.getByLabelText("Načítání souhrnu")).toBeInTheDocument()
    expect(screen.queryByText("Přihlášky")).not.toBeInTheDocument()
  })

  it("offers a retry and keeps access to the workflow tab when loading fails", async () => {
    get.mockReturnValue({ json: () => Promise.reject(new Error("down")) })
    renderSummary()
    expect(await screen.findByText("Souhrn se nepodařilo načíst")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zkusit znovu" })).toBeInTheDocument()
    expect(screen.queryByText("Přihlášky")).not.toBeInTheDocument()
    expect(screen.getByText("Obsah tipů")).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "K vyřízení" })).toBeInTheDocument()
  })

  it("keeps recommendations outside the workflow tab even when summary loading fails", async () => {
    get.mockReturnValue({ json: () => Promise.reject(new Error("down")) })
    renderSummary({ tab: "todo" })
    expect(await screen.findByText("Obsah tipů")).toBeInTheDocument()
    expect(screen.getByText("Obsah tipů").closest('[role="tabpanel"]')).toBeNull()
    expect(screen.queryByText("Souhrn se nepodařilo načíst")).not.toBeInTheDocument()
  })

  it("shows the failure in the Statistiky tab too, without charts", async () => {
    get.mockReturnValue({ json: () => Promise.reject(new Error("down")) })
    renderSummary({ tab: "statistics" })
    expect(await screen.findByText("Souhrn se nepodařilo načíst")).toBeInTheDocument()
    expect(screen.queryByText("Vývoj přihlášek")).not.toBeInTheDocument()
  })

  it("renders section cards in Souhrn with recommendations after the tab content", async () => {
    get.mockReturnValue({ json: () => Promise.resolve(ONE_REGISTRATION) })
    renderSummary()
    const tabs = screen.getByRole("tablist", { name: "Přehled akce" })
    expect(tabs).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Souhrn" })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("tab", { name: "Statistiky" })).toHaveAttribute(
      "aria-selected",
      "false",
    )
    expect(await screen.findByText("Přihlášky")).toBeInTheDocument()
    expect(screen.getByText("Obsah tipů")).toBeInTheDocument()
    expect(screen.getByText("Obsah tipů").closest('[role="tabpanel"]')).toBeNull()
    expect(
      screen
        .getByRole("tabpanel", { name: "Souhrn" })
        .compareDocumentPosition(screen.getByText("Obsah tipů")) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.queryByText("Vývoj přihlášek")).not.toBeInTheDocument()
  })

  it("shows the charts in the Statistiky tab", async () => {
    get.mockReturnValue({ json: () => Promise.resolve(ONE_REGISTRATION) })
    renderSummary({ tab: "statistics" })
    expect(await screen.findByText("Vývoj přihlášek")).toBeInTheDocument()
    expect(screen.queryByText("Přihlášky")).not.toBeInTheDocument()
    expect(screen.getByText("Obsah tipů")).toBeInTheDocument()
  })

  it("calls onTabChange when Statistiky is clicked", async () => {
    get.mockReturnValue({ json: () => Promise.resolve(ONE_REGISTRATION) })
    const onTabChange = vi.fn()
    renderSummary({ onTabChange })
    await userEvent.click(screen.getByRole("tab", { name: "Statistiky" }))
    expect(onTabChange).toHaveBeenCalledWith("statistics")
  })

  it("sums registrations, occupancy and payments", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve(
          makeRegistrationList([
            makeRegistrationSummary({ paidMinor: 450_000, balanceMinor: 0, paymentState: "paid" }),
            makeRegistrationSummary({ id: "0190c0de-0000-7000-8000-000000000002" }),
          ]),
        ),
    })
    renderSummary()
    expect(await screen.findByText("zbývá doplatit")).toBeInTheDocument()
    expect(await screen.findByText("K úhradě 9 000 Kč")).toBeInTheDocument()
    expect(screen.getByText("Přijato celkem 4 500 Kč")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Co zahrnuje přijatá částka" }))
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Přijatá částka zahrnuje i platby ke zrušeným přihláškám a je snížená o vratky.",
    )
  })
})
