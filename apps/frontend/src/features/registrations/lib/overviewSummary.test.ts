import { describe, expect, it } from "vitest"

import { makeRegistrationSummary, TERM_JULY } from "@/features/registrations/fixtures/registrations"
import {
  byUrgency,
  summarizeEvent,
  type TermOccupancy,
} from "@/features/registrations/lib/overviewSummary"

describe("summarizeEvent", () => {
  it("counts the payments of a cancelled registration as received, not its person or debt", () => {
    const active = makeRegistrationSummary({
      amountDueMinor: 450_000,
      paidMinor: 100_000,
      balanceMinor: 350_000,
      paymentState: "partial",
    })
    const cancelled = makeRegistrationSummary({
      id: "0190c0de-0000-7000-8000-000000000002",
      terms: [{ ...TERM_JULY, status: "cancelled" }],
      amountDueMinor: 0,
      paidMinor: 200_000,
      balanceMinor: -200_000,
      paymentState: "overpaid",
    })
    const summary = summarizeEvent([active, cancelled], [])
    expect(summary.paidMinor).toBe(300_000)
    expect(summary.registrationCount).toBe(1)
    expect(summary.debtMinor).toBe(350_000)
    expect(summary.overpaidCount).toBe(0)
  })
})

describe("byUrgency", () => {
  const entry = (id: string, pending: number, waitlisted: number): TermOccupancy => ({
    term: { id, label: id, startDate: "2027-07-01", endDate: "2027-07-08", capacity: 5 },
    confirmed: 0,
    pending,
    waitlisted,
  })

  it("puts terms waiting for a decision first, then those with a waitlist", () => {
    const sorted = byUrgency([
      entry("a", 0, 0),
      entry("b", 0, 2),
      entry("c", 3, 0),
      entry("d", 0, 0),
    ])
    expect(sorted.map(({ term }) => term.id)).toEqual(["c", "b", "a", "d"])
  })
})
