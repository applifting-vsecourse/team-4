import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import {
  type RegistrationFilter,
  type RegistrationList,
  type RegistrationSummary,
} from "@/features/registrations/api/eventRegistrationSchemas"
import { RegistrationsSection } from "@/features/registrations/components/RegistrationsSection/RegistrationsSection"

// Each GET answers with the next queued response (a list, a failure, or one
// that never arrives); the search params are kept to check that a refresh asks
// with the same filters.
const responses: (RegistrationList | Error | "never")[] = []
const requests: Record<string, string>[] = []
vi.mock("@/lib/api-client", () => ({
  api: {
    get: (_path: string, options: { searchParams: Record<string, string> }) => {
      requests.push(options.searchParams)
      const next = responses.shift() ?? new Error("no response queued")
      return {
        json: () => {
          if (next === "never") return new Promise(() => undefined)
          return next instanceof Error ? Promise.reject(next) : Promise.resolve(next)
        },
      }
    },
  },
}))

vi.mock("@tanstack/react-router", () => ({
  // Router-only props stay out; the rest (role, ref, handlers of a menu item) reach the anchor.
  Link: ({
    children,
    to: _to,
    params: _params,
    hash: _hash,
    search: _search,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    to?: string
    params?: unknown
    hash?: string
    search?: unknown
  }) => (
    <a
      href="#detail"
      {...props}
    >
      {children}
    </a>
  ),
}))

// jsdom lacks what the Radix select uses for pointer and scrolling.
beforeAll(() => {
  Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => undefined,
    scrollIntoView: () => undefined,
  })
})

beforeEach(() => {
  responses.length = 0
  requests.length = 0
})

const T1 = "0190c0de-0000-7000-8000-000000000001"
const T2 = "0190c0de-0000-7000-8000-000000000002"
const TERMS = [
  {
    id: T1,
    label: "1. turnus",
    startDate: "2027-07-01",
    endDate: "2027-07-07",
    capacity: 10,
  },
  {
    id: T2,
    label: "2. turnus",
    startDate: "2027-07-15",
    endDate: "2027-07-21",
    capacity: 4,
  },
]

const registration = (overrides: Partial<RegistrationSummary> = {}): RegistrationSummary => ({
  id: "0190c0de-0000-7000-8000-0000000000a1",
  receivedAt: "2026-10-10T07:31:05.000Z",
  firstName: "Eliška",
  lastName: "Svobodová",
  email: "eliska@example.test",
  phone: "+420601234567",
  terms: [
    {
      termId: T1,
      label: "1. turnus",
      startDate: "2027-07-01",
      endDate: "2027-07-07",
      priceMinor: 790_000,
      status: "confirmed",
    },
    {
      termId: T2,
      label: "2. turnus",
      startDate: "2027-07-15",
      endDate: "2027-07-21",
      priceMinor: 390_000,
      status: "waitlisted",
    },
  ],
  amountDueMinor: 790_000,
  paidMinor: 190_000,
  refundedMinor: 0,
  balanceMinor: 600_000,
  paymentState: "partial",
  ...overrides,
})

function renderSection(filter: RegistrationFilter = {}) {
  const onFilterChange = vi.fn()
  render(
    // No retries, as in the app (config/react-query.ts).
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: 0 } } })}>
      <RegistrationsSection
        organizationId="org"
        eventId="event"
        terms={TERMS}
        filter={filter}
        onFilterChange={onFilterChange}
      />
    </QueryClientProvider>,
  )
  return { onFilterChange }
}

describe("RegistrationsSection", () => {
  it("groups the rows by term, each with that term's status and the remaining amount", async () => {
    responses.push({ total: 1, registrations: [registration()] })
    renderSection()

    await screen.findAllByText("Eliška Svobodová")
    const july = screen.getByRole("rowheader", { name: /1\. turnus/ })
    const august = screen.getByRole("rowheader", { name: /2\. turnus/ })
    expect(july).toHaveTextContent("1 přihláška · volno 9 míst")
    // The waitlisted registration does not take a place.
    expect(august).toHaveTextContent("1 přihláška · volno 4 místa")

    const [first, second] = screen
      .getAllByText("Eliška Svobodová")
      .map((name) => name.closest("tr")!)
    expect(within(first!).getByText("Potvrzeno")).toBeInTheDocument()
    expect(within(second!).getByText("Náhradník")).toBeInTheDocument()
    for (const row of [first!, second!]) {
      expect(within(row).getByText("přijato 10. 10. 2026 9:31")).toBeInTheDocument()
      expect(within(row).getByText("K doplacení")).toBeInTheDocument()
      expect(within(row).getByText("6 000 Kč")).toBeInTheDocument()
      expect(within(row).getByText("z 7 900 Kč")).toBeInTheDocument()
    }
    expect(
      screen.getByText(
        "Zobrazeno 1 unikátní přihláška · 2 výskyty v termínech · celkem 1 přihláška v akci",
      ),
    ).toBeInTheDocument()
  })

  it("shows both unpaid and partially paid registrations under K doplacení", async () => {
    responses.push({
      total: 3,
      registrations: [
        registration(),
        registration({
          id: "0190c0de-0000-7000-8000-0000000000a2",
          firstName: "Adam",
          lastName: "Nový",
          paidMinor: 0,
          balanceMinor: 790_000,
          paymentState: "unpaid",
        }),
        registration({
          id: "0190c0de-0000-7000-8000-0000000000a3",
          firstName: "Pavla",
          lastName: "Plně uhrazená",
          paidMinor: 790_000,
          balanceMinor: 0,
          paymentState: "paid",
        }),
      ],
    })
    renderSection({ payment: "owing" })

    expect(await screen.findAllByText("Eliška Svobodová")).toHaveLength(2)
    expect(screen.getAllByText("Adam Nový")).toHaveLength(2)
    expect(screen.queryByText("Pavla Plně uhrazená")).not.toBeInTheDocument()
    expect(requests[0]).toEqual({})
  })

  it("keeps only the term rows of the chosen status and says no free places under a filter", async () => {
    responses.push({ total: 1, registrations: [registration()] })
    renderSection({ status: "waitlisted" })

    const [row, ...others] = await screen.findAllByText("Eliška Svobodová")
    expect(others).toHaveLength(0)
    expect(within(row!.closest("tr")!).getByText("Náhradník")).toBeInTheDocument()
    expect(screen.queryByRole("rowheader", { name: /1\. turnus/ })).not.toBeInTheDocument()
    expect(screen.getByRole("rowheader", { name: /2\. turnus/ })).not.toHaveTextContent(/volno/)
  })

  it("links each row to its detail", async () => {
    responses.push({ total: 1, registrations: [registration()] })
    renderSection()

    const links = await screen.findAllByRole("link", { name: "Přihláška Eliška Svobodová" })
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveTextContent("Eliška Svobodová")
  })

  it("offers the detail, a payment and an e-mail from the row's menu", async () => {
    responses.push({
      total: 1,
      registrations: [registration({ terms: [registration().terms[0]!] })],
    })
    renderSection()

    await userEvent.click(
      await screen.findByRole("button", { name: "Akce přihlášky Eliška Svobodová" }),
    )
    expect(screen.getByRole("menuitem", { name: "Otevřít detail" })).toBeInTheDocument()
    expect(screen.getByRole("menuitem", { name: "Napsat e-mail" })).toHaveAttribute(
      "href",
      "mailto:eliska@example.test",
    )
    await userEvent.click(screen.getByRole("menuitem", { name: "Zaznamenat platbu" }))
    expect(await screen.findByRole("dialog", { name: "Zaznamenat platbu" })).toBeInTheDocument()
  })

  it("returns the focus to the row's menu when the payment dialog closes", async () => {
    responses.push({
      total: 1,
      registrations: [registration({ terms: [registration().terms[0]!] })],
    })
    renderSection()

    const menu = await screen.findByRole("button", { name: "Akce přihlášky Eliška Svobodová" })
    await userEvent.click(menu)
    await userEvent.click(screen.getByRole("menuitem", { name: "Zaznamenat platbu" }))
    await screen.findByRole("dialog", { name: "Zaznamenat platbu" })
    await userEvent.keyboard("{Escape}")

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Zaznamenat platbu" })).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(menu).toHaveFocus())
  })

  it("tells an event without registrations from filters without a match", async () => {
    responses.push({ total: 0, registrations: [] })
    renderSection()
    expect(await screen.findByText("Tato akce zatím nemá žádné přihlášky")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Zrušit filtry" })).not.toBeInTheDocument()
  })

  it("offers to clear filters that match nothing", async () => {
    responses.push({ total: 3, registrations: [] })
    const { onFilterChange } = renderSection({ status: "waitlisted" })
    expect(await screen.findByText("Žádná přihláška neodpovídá filtrům")).toBeInTheDocument()

    const clear = screen.getAllByRole("button", { name: "Zrušit filtry" })
    await userEvent.click(clear[clear.length - 1]!)
    expect(onFilterChange).toHaveBeenCalledWith({})
  })

  it("never shows a failed first load as an empty list, and retries it", async () => {
    responses.push(new Error("Failed to fetch"))
    renderSection()
    expect(await screen.findByText("Data se nepodařilo načíst")).toBeInTheDocument()
    expect(screen.queryByText(/nemá žádné přihlášky/)).not.toBeInTheDocument()
    expect(screen.queryByText(/neodpovídá filtrům/)).not.toBeInTheDocument()

    responses.push({ total: 1, registrations: [registration()] })
    await userEvent.click(screen.getByRole("button", { name: "Zkusit znovu" }))
    expect((await screen.findAllByText("Eliška Svobodová"))[0]).toBeInTheDocument()
  })

  it("refreshes with the same filters and keeps the last list when that fails", async () => {
    const filter = { termId: T2, status: "waitlisted", payment: "owing" } as const
    responses.push({ total: 4, registrations: [registration()] })
    renderSection(filter)
    await screen.findAllByText("Eliška Svobodová")

    responses.push(new Error("Failed to fetch"))
    await userEvent.click(screen.getByRole("button", { name: "Aktualizovat" }))
    expect(await screen.findByText("Data se nepodařilo načíst")).toBeInTheDocument()
    expect(screen.getByText(/z posledního úspěšného načtení/)).toBeInTheDocument()
    expect(screen.getByText("Eliška Svobodová")).toBeInTheDocument()
    expect(screen.queryByText(/^Aktualizováno/)).not.toBeInTheDocument()
    expect(requests).toEqual([
      { termId: T2, status: "waitlisted" },
      { termId: T2, status: "waitlisted" },
    ])
  })

  it("shows progress while refreshing", async () => {
    responses.push({ total: 1, registrations: [registration()] })
    renderSection()
    await screen.findAllByText("Eliška Svobodová")

    responses.push("never")
    await userEvent.click(screen.getByRole("button", { name: "Aktualizovat" }))
    expect(await screen.findByRole("button", { name: "Aktualizuji…" })).toBeDisabled()
  })

  it("offers only the event's terms and passes a chosen filter on", async () => {
    responses.push({ total: 1, registrations: [registration()] })
    const { onFilterChange } = renderSection({ payment: "owing" })
    await screen.findAllByText("Eliška Svobodová")

    const term = screen.getByRole("radiogroup", { name: "Termín" })
    const radios = within(term).getAllByRole("radio")
    expect(radios).toHaveLength(3)
    expect(radios[0]).toBe(within(term).getByRole("radio", { name: "Vše" }))
    expect(radios[1]).toBe(within(term).getByRole("radio", { name: "1. turnus" }))
    expect(radios[2]).toBe(within(term).getByRole("radio", { name: "2. turnus" }))
    expect(radios[0]).toBeChecked()
    await userEvent.click(within(term).getByRole("radio", { name: "2. turnus" }))
    await waitFor(() =>
      expect(onFilterChange).toHaveBeenCalledWith({ payment: "owing", termId: T2 }),
    )
  })
})
