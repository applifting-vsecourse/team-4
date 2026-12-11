import { describe, expect, it } from "vitest"

import {
  calendarDays,
  formatCalendarDate,
  formatCalendarRange,
  formatPragueDate,
  MAX_TERM_DAYS,
} from "@/lib/date"

describe("calendar dates", () => {
  it("formats a date without a time zone shift", () => {
    expect(formatCalendarDate("2027-07-01")).toBe("1. 7. 2027")
  })

  it("shortens a range within one year", () => {
    expect(formatCalendarRange("2027-07-01", "2027-07-07")).toBe("1. 7. – 7. 7. 2027")
  })

  it("keeps both years across a new year", () => {
    expect(formatCalendarRange("2026-12-30", "2027-01-02")).toBe("30. 12. 2026 – 2. 1. 2027")
  })

  it("shows one date for a one-day term", () => {
    expect(formatCalendarRange("2027-07-08", "2027-07-08")).toBe("8. 7. 2027")
  })
})

describe("Prague dates", () => {
  it("takes the day in Prague, not in UTC", () => {
    // 23:30 UTC on 27 June is already 28 June in Prague (UTC+2 in summer).
    expect(formatPragueDate("2027-06-27T23:30:00Z")).toBe("28. 6. 2027")
  })
})

describe("calendarDays", () => {
  it("counts both end days and one day for the same date", () => {
    expect(calendarDays("2027-07-01", "2027-07-01")).toBe(1)
    expect(calendarDays("2027-07-01", "2027-07-07")).toBe(7)
  })

  it("allows 366 days in a leap year and counts 367 beyond", () => {
    expect(calendarDays("2028-01-01", "2028-12-31")).toBe(MAX_TERM_DAYS)
    expect(calendarDays("2028-01-01", "2029-01-01")).toBe(MAX_TERM_DAYS + 1)
    expect(calendarDays("2027-01-01", "2027-12-31")).toBe(365)
  })

  it("is not shifted by a daylight-saving change", () => {
    expect(calendarDays("2027-03-27", "2027-03-29")).toBe(3)
    expect(calendarDays("2027-10-30", "2027-11-01")).toBe(3)
  })
})
