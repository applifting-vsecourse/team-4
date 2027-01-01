import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { type RegistrationDetail as Detail } from "@/features/registrations/api/eventRegistrationSchemas"
import { NO_NEEDS } from "@/features/registrations/api/registrationSchemas"
import { RegistrationDetail } from "@/features/registrations/components/RegistrationDetail/RegistrationDetail"

const T1 = "0190c0de-0000-7000-8000-000000000001"
const T2 = "0190c0de-0000-7000-8000-000000000002"

const MIXED: Detail = {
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
  selectedPriceMinor: 1_180_000,
  amountDueMinor: 790_000,
  paidMinor: 190_000,
  refundedMinor: 0,
  balanceMinor: 600_000,
  paymentState: "partial",
  needs: NO_NEEDS,
  version: 0,
  gender: null,
  genderOther: null,
  requiresManualAccommodation: true,
  answers: [],
  // 28 June 2027, 10:00 in Prague.
  reminderAt: "2027-06-28T08:00:00.000Z",
  variableSymbol: "2027094",
  refunds: [],
  payments: [
    {
      id: "0190c0de-0000-7000-8000-0000000000b1",
      receivedOn: "2026-10-12",
      amountMinor: 90_000,
      source: "organizer",
    },
    {
      id: "0190c0de-0000-7000-8000-0000000000b2",
      receivedOn: "2026-10-14",
      amountMinor: 100_000,
      source: "organizer",
    },
  ],
}

// 20. 10. 2026 14:03 in Prague.
const UPDATED_AT = Date.parse("2026-10-20T12:03:00Z")

function renderDetail(
  registration: Detail,
  state: { isRefreshing?: boolean; hasRefreshFailed?: boolean } = {},
) {
  const onRefresh = vi.fn()
  render(
    <RegistrationDetail
      registration={registration}
      updatedAt={UPDATED_AT}
      isRefreshing={state.isRefreshing ?? false}
      hasRefreshFailed={state.hasRefreshFailed ?? false}
      onRefresh={onRefresh}
    />,
  )
  return { onRefresh }
}

/** Text with Intl's non-breaking spaces as plain ones. */
const plain = (text: string | null | undefined) => text?.replace(/\u00a0/g, " ")

/** The value next to a label in a summary. */
function valueOf(label: string) {
  return plain(screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent)
}

describe("RegistrationDetail", () => {
  it("shows contacts and each term with its dates, price and own status", async () => {
    renderDetail(MIXED)
    const terms = screen.getByText("1. turnus").closest("ul")!
    const [first, second] = within(terms).getAllByRole("listitem")
    expect(first).toHaveTextContent("1. 7. – 7. 7. 2027 · 7 900 Kč")
    expect(first).toHaveTextContent("Potvrzeno")
    expect(second).toHaveTextContent("Náhradník")
    await userEvent.click(screen.getByRole("tab", { name: "Údaje přihlášky" }))
    expect(valueOf("E-mail")).toBe("eliska@example.test")
    expect(valueOf("Telefon")).toBe("+420601234567")
  })

  it("summarises the amount due, the paid amount and the balance once", async () => {
    renderDetail(MIXED)
    await userEvent.click(screen.getByRole("tab", { name: "Platby" }))
    expect(valueOf("Celkem k úhradě")).toBe("7 900 Kč")
    expect(valueOf("Zaplaceno")).toBe("1 900 Kč")
    expect(valueOf("Zbývá zaplatit")).toBe("6 000 Kč")
    expect(screen.queryByText("Cena vybraných termínů")).not.toBeInTheDocument()
    expect(screen.queryByText("Částka za potvrzené termíny")).not.toBeInTheDocument()
    expect(valueOf("Datum připomenutí platby")).toBe("28. 6. 2027")
    expect(valueOf("Variabilní symbol")).toBe("2027094")
    expect(screen.queryByText(/Splatnost/)).not.toBeInTheDocument()
  })

  it("lists received payments newest first and sorts them by column", async () => {
    renderDetail(MIXED)
    await userEvent.click(screen.getByRole("tab", { name: "Platby" }))
    const amounts = () =>
      screen
        .getAllByRole("row")
        .slice(1)
        .map((row) => plain(row.textContent))

    expect(amounts()).toEqual(["14. 10. 20261 000 Kč", "12. 10. 2026900 Kč"])
    const dateHeader = screen.getByRole("columnheader", { name: /Datum/ })
    expect(dateHeader).toHaveAttribute("aria-sort", "descending")

    await userEvent.click(within(dateHeader).getByRole("button"))
    expect(dateHeader).toHaveAttribute("aria-sort", "ascending")
    expect(amounts()).toEqual(["12. 10. 2026900 Kč", "14. 10. 20261 000 Kč"])

    const amountHeader = screen.getByRole("columnheader", { name: /Částka/ })
    await userEvent.click(within(amountHeader).getByRole("button"))
    expect(amountHeader).toHaveAttribute("aria-sort", "ascending")
    expect(dateHeader).toHaveAttribute("aria-sort", "none")
    expect(amounts()).toEqual(["12. 10. 2026900 Kč", "14. 10. 20261 000 Kč"])
    await userEvent.click(within(amountHeader).getByRole("button"))
    expect(amounts()).toEqual(["14. 10. 20261 000 Kč", "12. 10. 2026900 Kč"])
  })

  it("says settled or overpaid instead of a remaining amount", async () => {
    const { unmount } = render(
      <RegistrationDetail
        registration={{ ...MIXED, paidMinor: 790_000, balanceMinor: 0, paymentState: "paid" }}
        updatedAt={UPDATED_AT}
        isRefreshing={false}
        hasRefreshFailed={false}
        onRefresh={vi.fn()}
      />,
    )
    await userEvent.click(screen.getByRole("tab", { name: "Platby" }))
    expect(valueOf("Zbývá zaplatit")).toBe("0 Kč")
    unmount()

    renderDetail({ ...MIXED, paidMinor: 800_000, balanceMinor: -10_000, paymentState: "overpaid" })
    await userEvent.click(screen.getByRole("tab", { name: "Platby" }))
    expect(valueOf("Přeplatek")).toBe("100 Kč")
  })

  it("has no amounts, reminder date or VS without an obligation", async () => {
    renderDetail({
      ...MIXED,
      terms: [{ ...MIXED.terms[1]! }],
      selectedPriceMinor: 390_000,
      amountDueMinor: 0,
      paidMinor: 0,
      balanceMinor: 0,
      paymentState: "none",
      reminderAt: null,
      variableSymbol: null,
      payments: [],
    })
    await userEvent.click(screen.getByRole("tab", { name: "Platby" }))
    expect(screen.getByText("Nevyžadována")).toBeInTheDocument()
    expect(screen.queryByText("Celkem k úhradě")).not.toBeInTheDocument()
    expect(screen.queryByText("Zbývá zaplatit")).not.toBeInTheDocument()
    expect(screen.queryByText("Datum připomenutí platby")).not.toBeInTheDocument()
    expect(screen.queryByText("Variabilní symbol")).not.toBeInTheDocument()
    expect(screen.getByText("Zatím nebyla zaznamenána žádná platba.")).toBeInTheDocument()
  })

  it("reloads on Aktualizovat and shows the progress", async () => {
    const { onRefresh } = renderDetail(MIXED)
    expect(screen.getByText(/aktualizováno 20\. 10\. 2026 14:03/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Aktualizovat" }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it("keeps the last data after a failed reload without calling them fresh", async () => {
    const { onRefresh } = renderDetail(MIXED, { hasRefreshFailed: true })
    expect(screen.getByText("Data se nepodařilo načíst")).toBeInTheDocument()
    expect(screen.queryByText(/aktualizováno/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("tab", { name: "Platby" }))
    expect(valueOf("Zbývá zaplatit")).toBe("6 000 Kč")
    await userEvent.click(screen.getByRole("button", { name: "Zkusit znovu" }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it("disables the reload while it runs", () => {
    renderDetail(MIXED, { isRefreshing: true })
    expect(screen.getByRole("button", { name: "Aktualizuji…" })).toBeDisabled()
  })

  it("separates stay, contact and history while preserving payment actions", async () => {
    renderDetail(MIXED)
    expect(screen.getByRole("tab", { name: "Pobyt" })).toHaveAttribute("aria-selected", "true")
    await userEvent.click(screen.getByRole("tab", { name: "Platby" }))
    const payment = within(screen.getByRole("region", { name: "Platby" }))
    expect(payment.getByText("6 000 Kč", { selector: ".text-h2" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("tab", { name: "Údaje přihlášky" }))
    expect(screen.getByRole("tab", { name: "Údaje přihlášky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    const contact = within(screen.getByRole("region", { name: "Kontakt" }))
    expect(contact.getByRole("link", { name: "eliska@example.test" })).toHaveAttribute(
      "href",
      "mailto:eliska@example.test",
    )
    expect(contact.getByRole("link", { name: "+420601234567" })).toHaveAttribute(
      "href",
      "tel:+420601234567",
    )
    await userEvent.click(screen.getByRole("tab", { name: "Historie" }))
    expect(screen.getByRole("tab", { name: "Historie" })).toHaveAttribute("aria-selected", "true")
  })
})
