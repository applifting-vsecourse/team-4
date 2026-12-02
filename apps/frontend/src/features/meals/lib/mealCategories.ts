import type { MealCategory, MealDay, MealOverview } from "@/features/meals/api/mealSchemas"

type Diet = MealCategory["diets"][number]

const DIET_LABELS: Record<Diet, string> = {
  vegetarian: "Vegetariánská",
  vegan: "Veganská",
  gluten_free: "Bezlepková",
  lactose_free: "Bezlaktózová",
}

export const BASIC_MEAL = "Základní strava"

/** The short marks of the table header; a legend names the ones in use. */
const ABBREVIATIONS: Record<Diet, string> = {
  vegetarian: "VEG",
  vegan: "VGN",
  gluten_free: "BLP",
  lactose_free: "BLK",
}

const DIET_ORDER: Diet[] = ["vegetarian", "vegan", "gluten_free", "lactose_free"]

const orderedDiets = (diets: Diet[]) => DIET_ORDER.filter((diet) => diets.includes(diet))

export const BASIC_ABBREVIATION = "ZÁK"

/** "Základní strava", "Veganská" or a combined portion: "Vegetariánská + Bezlaktózová". */
export const categoryLabel = (category: Pick<MealCategory, "diets">) =>
  category.diets.length === 0
    ? BASIC_MEAL
    : orderedDiets(category.diets)
        .map((diet) => DIET_LABELS[diet])
        .join(" + ")

/** "ZÁK", "VGN" or a combination: "VEG + BLK". */
export const categoryAbbreviation = (category: Pick<MealCategory, "diets">) =>
  category.diets.length === 0
    ? BASIC_ABBREVIATION
    : orderedDiets(category.diets)
        .map((diet) => ABBREVIATIONS[diet])
        .join(" + ")

/** Stable identity of a category across days. */
export const categoryKey = (category: Pick<MealCategory, "diets">) =>
  orderedDiets(category.diets).join("+")

/** The day's count of one column; a category nobody has that day is 0. */
export const categoryCount = (day: MealDay, column: Pick<MealCategory, "diets">) =>
  day.categories.find((category) => categoryKey(category) === categoryKey(column))?.count ?? 0

/** The categories somebody belongs to on any day: the columns of the table. */
export function mealColumns(overview: MealOverview): MealCategory[] {
  const columns = new Map<string, MealCategory>()
  for (const day of overview.days) {
    for (const category of day.categories) {
      const diets = orderedDiets(category.diets)
      columns.set(categoryKey(category), { ...category, diets })
    }
  }
  return [...columns.values()].sort((a, b) => {
    if (a.diets.length === 0) return b.diets.length === 0 ? 0 : -1
    if (b.diets.length === 0) return 1
    if (a.diets.length !== b.diets.length) return a.diets.length - b.diets.length
    const priority = (category: MealCategory) =>
      DIET_ORDER.reduce(
        (value, diet, index) => value + (category.diets.includes(diet) ? 2 ** (3 - index) : 0),
        0,
      )
    return priority(b) - priority(a)
  })
}

/** The abbreviations in use with their full names, basic meal first. */
export function mealLegend(columns: Pick<MealCategory, "diets">[]) {
  const used = new Set(columns.flatMap((column) => column.diets))
  const entries = [
    ...(columns.some((column) => column.diets.length === 0)
      ? [{ abbreviation: BASIC_ABBREVIATION, label: BASIC_MEAL }]
      : []),
    ...DIET_ORDER.filter((diet) => used.has(diet)).map((diet) => ({
      abbreviation: ABBREVIATIONS[diet],
      label: DIET_LABELS[diet],
    })),
  ]
  return entries
}
