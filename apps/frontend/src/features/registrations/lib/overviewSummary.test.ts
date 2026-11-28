import { describe, expect, it } from "vitest"

import {
  makeRegistrationSummary,
  TERM_AUGUST,
} from "@/features/registrations/fixtures/registrations"
import { countApplicationsByDay } from "@/features/registrations/lib/overviewSummary"

describe("countApplicationsByDay", () => {
  it("is empty without registrations", () => {
    expect(countApplicationsByDay([])).toEqual([])
  })

  it("counts a registration once per Prague day and fills the quiet days", () => {
    const days = countApplicationsByDay([
      makeRegistrationSummary({ receivedAt: "2027-03-02T09:15:00.000Z" }),
      makeRegistrationSummary({
        id: "0190c0de-0000-7000-8000-000000000002",
        receivedAt: "2027-03-02T20:00:00.000Z",
        terms: [
          makeRegistrationSummary().terms[0]!,
          { ...makeRegistrationSummary().terms[0]!, ...TERM_AUGUST },
        ],
      }),
      // 23:30 UTC is already the next day in Prague.
      makeRegistrationSummary({
        id: "0190c0de-0000-7000-8000-000000000003",
        receivedAt: "2027-03-04T23:30:00.000Z",
      }),
    ])
    expect(days).toEqual([
      { date: "2027-03-02", count: 2 },
      { date: "2027-03-03", count: 0 },
      { date: "2027-03-04", count: 0 },
      { date: "2027-03-05", count: 1 },
    ])
  })
})
