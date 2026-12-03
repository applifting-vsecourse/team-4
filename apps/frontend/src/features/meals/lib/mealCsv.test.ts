import { describe, expect, it } from "vitest"

import { mealOverviewSchema } from "@/features/meals/api/mealSchemas"
import { MEAL_OVERVIEW } from "@/features/meals/fixtures/meals"
import { mealCsv, mealCsvFileName } from "@/features/meals/lib/mealCsv"

const lines = (csv: string) => csv.replace(/^\uFEFF/, "").split("\r\n")

describe("mealCsv", () => {
  it("writes one row per day with the table's columns and totals", () => {
    const csv = mealCsv(MEAL_OVERVIEW, "Letní tábor Modrá Hora 2027")

    expect(csv.startsWith("\uFEFF")).toBe(true)
    const [header, first, ...rest] = lines(csv)
    expect(header).toBe(
      "Akce;Termín;Datum;Základní strava;Vegetariánská;Veganská;Bezlepková;" +
        "Vegetariánská + Bezlaktózová;Celkem osob",
    )
    expect(first).toBe("Letní tábor Modrá Hora 2027;Turnus 1;2027-07-04;14;5;1;2;2;24")
    // 14 days, then the closing line end.
    expect(rest).toHaveLength(14)
    expect(rest.at(-1)).toBe("")
  })

  it("writes 0 for a category nobody has that day", () => {
    const overview = mealOverviewSchema.parse({
      ...MEAL_OVERVIEW,
      days: [
        { date: "2027-07-04", total: 3, categories: [{ diets: [], count: 3 }] },
        {
          date: "2027-07-05",
          total: 4,
          categories: [
            { diets: [], count: 2 },
            { diets: ["vegan"], count: 2 },
          ],
        },
      ],
    })

    expect(lines(mealCsv(overview, "Akce")).slice(0, 3)).toEqual([
      "Akce;Termín;Datum;Základní strava;Veganská;Celkem osob",
      "Akce;Turnus 1;2027-07-04;3;0;3",
      "Akce;Turnus 1;2027-07-05;2;2;4",
    ])
  })

  it("leaves out names and diet notes", () => {
    expect(mealCsv(MEAL_OVERVIEW, "Akce")).not.toMatch(/Svobodová|Dvořák|ořechy|ryb/)
  })

  it("quotes separators and keeps text from being read as a formula", () => {
    const overview = { ...MEAL_OVERVIEW, termLabel: 'Turnus "A"; ráno' }
    const [, row] = lines(mealCsv(overview, "=SUM(A1)"))

    expect(row).toMatch(/^'=SUM\(A1\);"Turnus ""A""; ráno";2027-07-04;/)
  })
})

describe("mealCsvFileName", () => {
  it("names the event and the term without diacritics", () => {
    expect(mealCsvFileName(MEAL_OVERVIEW, "Letní tábor Modrá Hora 2027")).toBe(
      "stravovani-letni-tabor-modra-hora-2027-turnus-1-2027-07-04.csv",
    )
  })
})
