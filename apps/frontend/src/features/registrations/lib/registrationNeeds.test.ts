import { describe, expect, it } from "vitest"

import { NO_NEEDS } from "@/features/registrations/api/registrationSchemas"
import {
  formatDiet,
  formatHealth,
  formatTransport,
  hasAdjacentTerms,
  newRegistrationNeedsSchema,
  validateNeeds,
} from "@/features/registrations/lib/registrationNeeds"

describe("validateNeeds", () => {
  it("accepts needs left empty", () => {
    expect(validateNeeds(NO_NEEDS)).toEqual({})
  })

  it("puts each limit at its own field, counting the trimmed text", () => {
    expect(
      validateNeeds({
        ...NO_NEEDS,
        transportThereNote: `${"x".repeat(500)}   `,
        transportBackNote: "x".repeat(501),
        dietNote: "x".repeat(501),
        health: "x".repeat(2001),
      }),
    ).toEqual({
      transportBackNote: "Poznámka k dopravě zpět může mít nejvýše 500 znaků.",
      dietNote: "Poznámka ke stravě může mít nejvýše 500 znaků.",
      health: "Zdravotní omezení mohou mít nejvýše 2000 znaků.",
    })
  })

  it("refuses “Bez omezení” together with a diet choice", () => {
    expect(validateNeeds({ ...NO_NEEDS, hasNoDietRestriction: true, diet: ["vegan"] })).toEqual({
      diet: "„Bez omezení“ nejde vybrat spolu s jinou volbou stravy.",
    })
  })
})

describe("newRegistrationNeedsSchema (S5-03)", () => {
  it("asks for the transport each way", () => {
    const result = newRegistrationNeedsSchema.safeParse({ ...NO_NEEDS, transportThere: "own" })
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
      ["transportBack", "Vyberte vlastní, nebo společnou dopravu zpět."],
    ])
    expect(
      newRegistrationNeedsSchema.safeParse({
        ...NO_NEEDS,
        transportThere: "own",
        transportBack: "shared",
      }).success,
    ).toBe(true)
  })
})

describe("hasAdjacentTerms", () => {
  it("uses inclusive adjacent dates and only the currently supplied terms", () => {
    expect(
      hasAdjacentTerms([
        { startDate: "2027-07-08", endDate: "2027-07-10" },
        { startDate: "2027-07-01", endDate: "2027-07-07" },
      ]),
    ).toBe(true)
    expect(hasAdjacentTerms([{ startDate: "2027-07-01", endDate: "2027-07-07" }])).toBe(false)
    expect(
      hasAdjacentTerms([
        { startDate: "2027-07-01", endDate: "2027-07-07" },
        { startDate: "2027-07-09", endDate: "2027-07-10" },
      ]),
    ).toBe(false)
  })
})

describe("formatting for the detail and the change summary", () => {
  it("reads “Neuvedeno” for empty parts, never “Bez omezení”", () => {
    expect([
      formatTransport(NO_NEEDS, "there"),
      formatDiet(NO_NEEDS),
      formatHealth(NO_NEEDS),
    ]).toEqual(["Neuvedeno", "Neuvedeno", "Neuvedeno"])
  })

  it("keeps the choice and the note apart", () => {
    const needs = {
      ...NO_NEEDS,
      transportThere: "shared" as const,
      transportThereNote: "Z Pardubic",
      transportBack: "own" as const,
      diet: ["vegetarian" as const, "lactose_free" as const],
      dietNote: "Bez ořechů",
    }
    expect(formatTransport(needs, "there")).toBe("Společná doprava · Z Pardubic")
    expect(formatTransport(needs, "back")).toBe("Vlastní doprava")
    expect(formatDiet(needs)).toBe("Vegetariánská, Bezlaktózová · Bez ořechů")
    expect(formatDiet({ ...NO_NEEDS, hasNoDietRestriction: true })).toBe("Bez omezení")
    expect(formatTransport({ ...NO_NEEDS, transportBackNote: "Odvezou rodiče" }, "back")).toBe(
      "Odvezou rodiče",
    )
  })
})
