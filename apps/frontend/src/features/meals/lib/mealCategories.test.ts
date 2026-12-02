import { describe, expect, it } from "vitest"

import type { MealOverview } from "@/features/meals/api/mealSchemas"
import { MEAL_OVERVIEW_ALL_CATEGORIES } from "@/features/meals/fixtures/meals"
import {
  categoryAbbreviation,
  categoryKey,
  categoryLabel,
  mealColumns,
  mealLegend,
} from "@/features/meals/lib/mealCategories"

describe("categoryLabel", () => {
  it("names no diet as the basic meal", () => {
    expect(categoryLabel({ diets: [] })).toBe("Základní strava")
  })

  it("joins a combination into one portion", () => {
    expect(categoryLabel({ diets: ["vegetarian", "lactose_free"] })).toBe(
      "Vegetariánská + Bezlaktózová",
    )
    expect(categoryKey({ diets: ["vegetarian", "lactose_free"] })).toBe("vegetarian+lactose_free")
  })
})

describe("categoryAbbreviation", () => {
  it("abbreviates single categories and combinations", () => {
    expect(categoryAbbreviation({ diets: [] })).toBe("ZÁK")
    expect(categoryAbbreviation({ diets: ["vegan"] })).toBe("VGN")
    expect(categoryAbbreviation({ diets: ["gluten_free"] })).toBe("BLP")
    expect(categoryAbbreviation({ diets: ["vegetarian", "lactose_free"] })).toBe("VEG + BLK")
  })
})

describe("mealLegend", () => {
  it("names only the abbreviations in use, basic meal first", () => {
    expect(
      mealLegend([{ diets: ["lactose_free", "vegetarian"] }, { diets: [] }, { diets: ["vegan"] }]),
    ).toEqual([
      { abbreviation: "ZÁK", label: "Základní strava" },
      { abbreviation: "VEG", label: "Vegetariánská" },
      { abbreviation: "VGN", label: "Veganská" },
      { abbreviation: "BLK", label: "Bezlaktózová" },
    ])
  })

  it("has no basic meal entry when nobody eats it", () => {
    expect(mealLegend([{ diets: ["vegan"] }])).toEqual([{ abbreviation: "VGN", label: "Veganská" }])
  })
})

describe("mealColumns", () => {
  it("unions later-day categories and orders all combinations deterministically", () => {
    const columns = mealColumns(MEAL_OVERVIEW_ALL_CATEGORIES)
    expect(columns).toHaveLength(16)
    expect(columns.map(categoryKey)).toEqual([
      "",
      "vegetarian",
      "vegan",
      "gluten_free",
      "lactose_free",
      "vegetarian+vegan",
      "vegetarian+gluten_free",
      "vegetarian+lactose_free",
      "vegan+gluten_free",
      "vegan+lactose_free",
      "gluten_free+lactose_free",
      "vegetarian+vegan+gluten_free",
      "vegetarian+vegan+lactose_free",
      "vegetarian+gluten_free+lactose_free",
      "vegan+gluten_free+lactose_free",
      "vegetarian+vegan+gluten_free+lactose_free",
    ])
  })

  it("normalizes category identity without mutating API categories", () => {
    const overview: MealOverview = {
      ...MEAL_OVERVIEW_ALL_CATEGORIES,
      days: [
        {
          ...MEAL_OVERVIEW_ALL_CATEGORIES.days[0]!,
          categories: [
            { diets: ["lactose_free", "vegetarian"], count: 2 },
            { diets: ["vegetarian", "lactose_free"], count: 3 },
          ],
        },
      ],
    }
    const original = overview.days[0]!.categories.map((category) => [...category.diets])
    expect(mealColumns(overview)).toEqual([{ diets: ["vegetarian", "lactose_free"], count: 3 }])
    expect(overview.days[0]!.categories.map((category) => category.diets)).toEqual(original)
  })
})
