import { describe, expect, it } from "vitest"

import { catalogFilterSchema } from "@/features/public-events/api/publicEventSchemas"
import { isCatalogFiltered } from "@/features/public-events/lib/catalogFilter"

describe("catalogFilterSchema", () => {
  it("keeps a period whose end is on or after its start", () => {
    expect(catalogFilterSchema.parse({ from: "2027-07-10", to: "2027-07-10" })).toEqual({
      from: "2027-07-10",
      to: "2027-07-10",
    })
  })

  it("drops a day that does not exist, so the server is never asked with it", () => {
    expect(catalogFilterSchema.parse({ from: "2027-02-30", to: "2027-13-45", q: "tabor" })).toEqual(
      { from: undefined, to: undefined, q: "tabor" },
    )
    expect(catalogFilterSchema.parse({ from: "2028-02-29" })).toEqual({ from: "2028-02-29" })
  })

  it("drops an end before the start, as the date pickers do not offer it", () => {
    expect(catalogFilterSchema.parse({ from: "2027-07-31", to: "2027-07-10" })).toEqual({
      from: "2027-07-31",
      to: undefined,
    })
  })
})

describe("isCatalogFiltered", () => {
  it("is off without values and for blank text", () => {
    expect(isCatalogFiltered({})).toBe(false)
    expect(isCatalogFiltered({ q: " ", place: "" })).toBe(false)
  })

  it("is on for any search or filter", () => {
    expect(isCatalogFiltered({ q: "x" })).toBe(true)
    expect(isCatalogFiltered({ from: "2027-01-01" })).toBe(true)
    expect(isCatalogFiltered({ place: "Praha" })).toBe(true)
    expect(isCatalogFiltered({ open: true })).toBe(true)
  })
})
