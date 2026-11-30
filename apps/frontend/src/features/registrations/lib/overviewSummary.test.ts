import { describe, expect, it } from "vitest"

import { byUrgency, type TermOccupancy } from "@/features/registrations/lib/overviewSummary"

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
