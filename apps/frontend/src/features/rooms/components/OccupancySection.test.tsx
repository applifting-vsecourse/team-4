import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { type TermOccupancy } from "@/features/rooms/api/roomSchemas"
import { OccupancySection } from "@/features/rooms/components/OccupancySection"

// The links need a router; the tests read their name and the search they open.
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    search,
    "aria-label": label,
  }: {
    children: React.ReactNode
    search?: Record<string, string>
    "aria-label"?: string
  }) => (
    <a
      href={`#${new URLSearchParams(search).toString()}`}
      aria-label={label}
    >
      {children}
    </a>
  ),
}))

const term = (
  label: string,
  counts: Pick<TermOccupancy, "capacity" | "confirmed" | "free" | "waitlisted">,
): TermOccupancy => ({
  id: `term-${label}`,
  label,
  startDate: "2027-07-01",
  endDate: "2027-07-07",
  baseBeds: counts.capacity,
  extraBeds: 0,
  ...counts,
})

const FULL = term("T1", { capacity: 2, confirmed: 2, free: 0, waitlisted: 1 })
const OPEN = term("T2", { capacity: 5, confirmed: 0, free: 5, waitlisted: 0 })
const NO_BEDS = term("T3", { capacity: 0, confirmed: 0, free: 0, waitlisted: 2 })

// 20. 10. 2026 14:03 in Prague.
const UPDATED_AT = Date.parse("2026-10-20T12:03:00Z")

function renderSection(
  terms: TermOccupancy[],
  state: { isRefreshing?: boolean; hasRefreshFailed?: boolean } = {},
) {
  const onRefresh = vi.fn()
  render(
    <OccupancySection
      organizationId="org"
      eventId="event"
      terms={terms}
      updatedAt={UPDATED_AT}
      isRefreshing={state.isRefreshing ?? false}
      hasRefreshFailed={state.hasRefreshFailed ?? false}
      onRefresh={onRefresh}
    />,
  )
  return { onRefresh }
}

const SHORT = term("T4", { capacity: 3, confirmed: 5, free: 0, waitlisted: 0 })

/** The card of the term. */
const card = (label: string) => within(screen.getByRole("region", { name: `Termín ${label}` }))

/** The deciding figure: the number under "Volná místa". */
const freeOf = (label: string) =>
  card(label).getByText("Volná místa").nextElementSibling?.textContent

describe("OccupancySection", () => {
  it("shows a card per term: free places, confirmed against capacity, the waiting apart, and links", () => {
    renderSection([FULL, OPEN])

    expect(screen.getAllByRole("listitem")).toHaveLength(2)
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    expect(freeOf("T2")).toBe("5")
    expect(card("T2").getByText(/z kapacity/)).toHaveTextContent("0 potvrzených z kapacity 5")
    expect(card("T2").getByText(/Náhradníci/)).toHaveTextContent("Náhradníci mimo kapacitu: 0")
    expect(card("T2").getByText("1. 7. – 7. 7. 2027")).toBeInTheDocument()
    expect(card("T2").getByRole("link", { name: "Rozdělení – T2" })).toHaveAttribute(
      "href",
      "#tab=split&term=term-T2&view=assignment",
    )
    expect(card("T2").getByRole("link", { name: "Pokoje a kapacity – T2" })).toHaveAttribute(
      "href",
      "#tab=rooms&term=term-T2",
    )
    expect(screen.getByText("Aktualizováno 20. 10. 2026 14:03")).toBeInTheDocument()
  })

  it("says when a term is full, has no beds or lacks places", () => {
    renderSection([FULL, NO_BEDS, SHORT])

    expect(freeOf("T1")).toBe("0")
    expect(card("T1").getByText("Termín je plně obsazený")).toBeInTheDocument()
    expect(card("T1").getByText(/z kapacity/)).toHaveTextContent("2 potvrzení z kapacity 2")
    expect(card("T1").getByText(/Náhradníci/)).toHaveTextContent("Náhradníci mimo kapacitu: 1")

    expect(card("T3").getByText("Termín nemá dostupná lůžka")).toBeInTheDocument()
    expect(card("T3").getByText(/Náhradníci/)).toHaveTextContent("Náhradníci mimo kapacitu: 2")

    expect(card("T4").getByText("Chybí 2 místa")).toBeInTheDocument()
    expect(card("T4").getByText(/z kapacity/)).toHaveTextContent("5 potvrzených z kapacity 3")
    expect(card("T4").queryByText("Termín je plně obsazený")).not.toBeInTheDocument()
  })

  it("reloads the counts on Aktualizovat", async () => {
    const { onRefresh } = renderSection([FULL])
    await userEvent.click(screen.getByRole("button", { name: "Aktualizovat" }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it("shows the progress of a reload", () => {
    renderSection([FULL], { isRefreshing: true })
    expect(screen.getByRole("button", { name: "Aktualizuji…" })).toBeDisabled()
    expect(screen.getByRole("region", { name: "Obsazenost po termínech" })).toHaveAttribute(
      "aria-busy",
      "true",
    )
  })

  it("keeps the last counts after a failed reload, saying they are not fresh", async () => {
    const { onRefresh } = renderSection([FULL], { hasRefreshFailed: true })

    expect(screen.getByText("Aktualizace se nezdařila")).toBeInTheDocument()
    expect(
      screen.getByText("Zobrazené údaje jsou z posledního úspěšného načtení (20. 10. 2026 14:03)."),
    ).toBeInTheDocument()
    expect(screen.queryByText(/^Aktualizováno/)).not.toBeInTheDocument()
    expect(freeOf("T1")).toBe("0")

    await userEvent.click(screen.getByRole("button", { name: "Zkusit znovu" }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it("points to adding a term when the event has none", () => {
    renderSection([])
    expect(screen.getByText(/Akce zatím nemá žádné termíny/)).toBeInTheDocument()
    expect(screen.getByText("Přidat termín")).toBeInTheDocument()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Aktualizovat" })).not.toBeInTheDocument()
  })
})
