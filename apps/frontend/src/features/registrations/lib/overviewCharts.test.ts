import { describe, expect, it } from "vitest"

import {
  makeRegistrationSummary,
  TERM_AUGUST,
  TERM_JULY,
} from "@/features/registrations/fixtures/registrations"
import {
  cumulativePlaces,
  funnelStages,
  moneyByTerm,
  projectFill,
} from "@/features/registrations/lib/overviewCharts"

const uuid = (n: number) => `0190c0de-0000-7000-8000-${String(n).padStart(12, "0")}`
const NOW = new Date("2027-03-08T12:00:00Z")

describe("cumulativePlaces", () => {
  it("is empty without registrations", () => {
    expect(cumulativePlaces([], NOW)).toEqual([])
  })

  it("adds up the places per Prague day up to today, quiet days included", () => {
    const series = cumulativePlaces(
      [
        makeRegistrationSummary({ receivedAt: "2027-03-02T09:15:00.000Z" }),
        makeRegistrationSummary({
          id: uuid(2),
          receivedAt: "2027-03-02T20:00:00.000Z",
          terms: [TERM_JULY, TERM_AUGUST],
        }),
        // 23:30 UTC is already the next day in Prague.
        makeRegistrationSummary({ id: uuid(3), receivedAt: "2027-03-04T23:30:00.000Z" }),
      ],
      NOW,
    )
    expect(series.slice(0, 5)).toEqual([
      { date: "2027-03-02", total: 3 },
      { date: "2027-03-03", total: 3 },
      { date: "2027-03-04", total: 3 },
      { date: "2027-03-05", total: 4 },
      { date: "2027-03-06", total: 4 },
    ])
    expect(series.at(-1)).toEqual({ date: "2027-03-08", total: 4 })
  })

  it("skips a malformed date and does not count a released term", () => {
    const series = cumulativePlaces(
      [
        makeRegistrationSummary({ receivedAt: "not a date" }),
        makeRegistrationSummary({
          id: uuid(2),
          receivedAt: "2027-03-08T08:00:00.000Z",
          terms: [{ ...TERM_JULY, status: "cancelled" }, TERM_AUGUST],
        }),
      ],
      NOW,
    )
    expect(series).toEqual([{ date: "2027-03-08", total: 1 }])
  })
})

describe("projectFill", () => {
  const series = (totals: number[]) =>
    totals.map((total, index) => ({ date: `2027-03-0${index + 1}`, total }))

  it("says the capacity is full", () => {
    expect(projectFill(series([2, 5, 10]), 10, NOW)).toEqual({ kind: "full" })
  })

  it("is unknown while the history is short", () => {
    expect(projectFill(series([2, 4]), 20, NOW)).toEqual({ kind: "unknown" })
  })

  it("is stalled when nothing came in the last week", () => {
    expect(projectFill(series([4, 4, 4, 4, 4, 4, 4, 4]), 20, NOW)).toEqual({ kind: "stalled" })
  })

  it("is stalled when cancellations made the last week negative", () => {
    expect(projectFill(series([10, 10, 10, 10, 10, 10, 10, 4]), 20, NOW)).toEqual({
      kind: "stalled",
    })
  })

  it("takes the pace over the days it has when the history is shorter than a week", () => {
    // 20 places in 4 days is 5 a day, 10 to go.
    expect(projectFill(series([5, 10, 15, 20]), 30, new Date("2027-03-04T12:00:00Z"))).toEqual({
      kind: "daysLeft",
      days: 2,
    })
  })

  it("does not project further than a year", () => {
    expect(projectFill(series([0, 0, 0, 0, 0, 0, 0, 1]), 9999, NOW)).toEqual({ kind: "unknown" })
  })

  it("counts the days left at the pace of the last week", () => {
    // 8 places in the last 7 days: about 1.14 a day, 12 places to go.
    expect(projectFill(series([0, 2, 4, 6, 6, 8, 8, 8]), 20, NOW)).toEqual({
      kind: "daysLeft",
      days: 11,
    })
  })
})

describe("funnelStages", () => {
  it("counts the registrations that got to each stage", () => {
    const stages = funnelStages(
      [
        makeRegistrationSummary({ id: uuid(1), paymentState: "paid" }),
        makeRegistrationSummary({ id: uuid(2) }),
        makeRegistrationSummary({ id: uuid(3), terms: [TERM_AUGUST] }),
        makeRegistrationSummary({ id: uuid(4), terms: [{ ...TERM_JULY, status: "cancelled" }] }),
      ],
      1,
    )
    expect(stages.map(({ key, count }) => [key, count])).toEqual([
      ["registered", 3],
      ["confirmed", 2],
      ["paid", 1],
      ["placed", 1],
    ])
  })

  it("leaves out the room stage until it is known", () => {
    expect(funnelStages([], undefined).map(({ key }) => key)).toEqual([
      "registered",
      "confirmed",
      "paid",
    ])
  })
})

describe("moneyByTerm", () => {
  const terms = [
    {
      id: TERM_JULY.termId,
      label: "Turnus 1",
      startDate: "2027-07-04",
      endDate: "2027-07-17",
      capacity: 10,
    },
    {
      id: TERM_AUGUST.termId,
      label: "Turnus 2",
      startDate: "2027-08-01",
      endDate: "2027-08-14",
      capacity: 10,
    },
  ]

  it("shares a registration's payments and debt among its confirmed terms by price", () => {
    const result = moneyByTerm(
      [
        makeRegistrationSummary({
          terms: [TERM_JULY, { ...TERM_AUGUST, status: "confirmed", priceMinor: 150_000 }],
          amountDueMinor: 600_000,
          paidMinor: 300_000,
          balanceMinor: 300_000,
        }),
      ],
      terms,
    )
    // 450 000 : 150 000 = 3 : 1
    expect(result.map(({ paidMinor, remainingMinor }) => [paidMinor, remainingMinor])).toEqual([
      [225_000, 225_000],
      [75_000, 75_000],
    ])
  })

  it("ignores a registration without a confirmed term", () => {
    const result = moneyByTerm([makeRegistrationSummary({ terms: [TERM_AUGUST] })], terms)
    expect(result.every(({ paidMinor, remainingMinor }) => paidMinor + remainingMinor === 0)).toBe(
      true,
    )
  })
})
