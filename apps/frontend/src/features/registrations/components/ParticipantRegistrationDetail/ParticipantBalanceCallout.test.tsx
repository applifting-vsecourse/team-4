import { render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { type TermParticipation } from "@/lib/participation"

import { ParticipantBalanceCallout } from "@/features/registrations/components/ParticipantRegistrationDetail/ParticipantBalanceCallout"

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, hash }: { children: React.ReactNode; to: string; hash?: string }) => (
    <a href={hash ? `${to}#${hash}` : to}>{children}</a>
  ),
}))

const term = (status: TermParticipation, priceMinor = 450_000) => ({
  termId: `term-${status}-${priceMinor}`,
  label: "1. turnus",
  startDate: "2027-07-06",
  endDate: "2027-07-12",
  priceMinor,
  status,
})

function renderCallout(input: {
  terms: ReturnType<typeof term>[]
  amountDueMinor: number
  paidMinor: number
}) {
  render(
    <ParticipantBalanceCallout
      registration={{
        id: "0190c0de-0000-7000-8000-0000000000a1",
        selectedPriceMinor: input.terms
          .filter((candidate) => candidate.status !== "cancelled")
          .reduce((sum, candidate) => sum + candidate.priceMinor, 0),
        ...input,
      }}
    />,
  )
  return screen.queryByRole("region", { name: "Stav platby" })
}

describe("ParticipantBalanceCallout", () => {
  it("shows the remaining debt with a primary jump to the payment", () => {
    const status = renderCallout({
      terms: [term("confirmed")],
      amountDueMinor: 450_000,
      paidMinor: 200_000,
    })

    expect(status).not.toBeNull()
    const region = within(status!)
    expect(region.getByText("Zbývá zaplatit")).toBeInTheDocument()
    expect(region.getByText("2 500 Kč")).toHaveClass("text-destructive")
    expect(region.queryByText("K doplacení")).not.toBeInTheDocument()
    expect(region.getByRole("link", { name: "Platební údaje" })).toHaveAttribute(
      "href",
      expect.stringMatching(/#platba$/),
    )
    // The Platba card already says how much was paid.
    expect(region.queryByText(/Zaplaceno/)).not.toBeInTheDocument()
  })

  it("shows an overpayment of a confirmed registration", () => {
    const status = renderCallout({
      terms: [term("confirmed")],
      amountDueMinor: 450_000,
      paidMinor: 500_000,
    })

    expect(status).not.toBeNull()
    const region = within(status!)
    expect(
      region.getByText("Přeplatek", { selector: 'span[data-slot="badge"]' }),
    ).toBeInTheDocument()
    expect(region.getByText("500 Kč")).toBeInTheDocument()
    expect(region.getByRole("link", { name: "Platební údaje" })).toBeInTheDocument()
  })

  it("shows an overpayment when every term is released", () => {
    const status = renderCallout({
      terms: [term("cancelled"), term("cancelled", 300_000)],
      amountDueMinor: 0,
      paidMinor: 200_000,
    })

    expect(status).not.toBeNull()
    const region = within(status!)
    expect(
      region.getByText("Přeplatek", { selector: 'span[data-slot="badge"]' }),
    ).toBeInTheDocument()
    expect(region.getByText("2 000 Kč")).toBeInTheDocument()
  })

  it.each([
    {
      case: "paid in full",
      terms: [term("confirmed")],
      amountDueMinor: 450_000,
      paidMinor: 450_000,
    },
    { case: "free", terms: [term("confirmed", 0)], amountDueMinor: 0, paidMinor: 0 },
    {
      case: "preliminary, even with money received",
      terms: [term("pending"), term("waitlisted", 300_000)],
      amountDueMinor: 0,
      paidMinor: 100_000,
    },
    {
      case: "cancelled without money",
      terms: [term("cancelled")],
      amountDueMinor: 0,
      paidMinor: 0,
    },
  ])("renders nothing when $case", ({ terms, amountDueMinor, paidMinor }) => {
    expect(renderCallout({ terms, amountDueMinor, paidMinor })).toBeNull()
  })
})
