import { mealOverviewSchema, type MealOverview } from "@/features/meals/api/mealSchemas"

// Preview data, parsed with the API schema so it can't drift from the
// contract. Term ids match the event fixtures.

const uuid = (n: number) => `0190c0de-0000-7000-8000-${String(n).padStart(12, "0")}`

const dayRange = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `2027-07-${String(from + i).padStart(2, "0")}`)

const categories = [
  { diets: [], count: 14 },
  { diets: ["vegetarian"], count: 5 },
  { diets: ["vegan"], count: 1 },
  { diets: ["vegetarian", "lactose_free"], count: 2 },
  { diets: ["gluten_free"], count: 2 },
]

/** Turnus 1 of the open summer camp: 24 confirmed participants on each of its 14 days. */
export const MEAL_OVERVIEW: MealOverview = mealOverviewSchema.parse({
  termId: uuid(101),
  termLabel: "Turnus 1",
  startDate: "2027-07-04",
  endDate: "2027-07-17",
  participants: 24,
  days: dayRange(4, 17).map((date) => ({ date, total: 24, categories })),
  notes: [
    {
      registrationId: uuid(601),
      firstName: "Eliška",
      lastName: "Svobodová",
      note: "Alergie na ořechy, stopy nevadí.",
    },
    {
      registrationId: uuid(602),
      firstName: "Jakub",
      lastName: "Dvořák",
      note: "Bez ryb.",
    },
  ],
})

/** Turnus 2 has nobody confirmed yet. */
export const MEAL_OVERVIEW_EMPTY: MealOverview = mealOverviewSchema.parse({
  termId: uuid(102),
  termLabel: "Turnus 2",
  startDate: "2027-08-01",
  endDate: "2027-08-14",
  participants: 0,
  days: [],
  notes: [],
})

const daysBetween = (start: string, end: string) => {
  const days: string[] = []
  for (
    let time = Date.parse(`${start}T00:00:00Z`);
    time <= Date.parse(`${end}T00:00:00Z`);
    time += 86_400_000
  ) {
    days.push(new Date(time).toISOString().slice(0, 10))
  }
  return days
}

/** A six-week stay: 45 days, more rows than fit on one printed page. */
export const MEAL_OVERVIEW_LONG: MealOverview = mealOverviewSchema.parse({
  ...MEAL_OVERVIEW,
  termLabel: "Prázdninový pobyt",
  startDate: "2027-08-01",
  endDate: "2027-09-14",
  days: daysBetween("2027-08-01", "2027-09-14").map((date) => ({ date, total: 24, categories })),
})

/** A term whose participants have no diet notes: the counts take the whole width. */
export const MEAL_OVERVIEW_NO_NOTES: MealOverview = mealOverviewSchema.parse({
  ...MEAL_OVERVIEW,
  notes: [],
})

const allDietCategories = Array.from({ length: 16 }, (_, mask) => ({
  diets: ["vegetarian", "vegan", "gluten_free", "lactose_free"].filter(
    (_, index) => (mask & (1 << index)) !== 0,
  ),
  count: mask % 4,
}))

/** Adjustable Storybook data: up to one year of days and all 16 diet combinations. */
export function makeMealOverviewMock({
  dayCount = 90,
  categoryCount = allDietCategories.length,
}: { dayCount?: number; categoryCount?: number } = {}): MealOverview {
  const daysToCreate = Math.max(1, Math.min(365, Math.floor(dayCount)))
  const categoriesToCreate = Math.max(
    1,
    Math.min(allDietCategories.length, Math.floor(categoryCount)),
  )
  const startDate = "2027-07-04"
  const endDate = new Date(Date.parse(`${startDate}T00:00:00Z`) + (daysToCreate - 1) * 86_400_000)
    .toISOString()
    .slice(0, 10)
  const participants = 24
  const selectedCategories = allDietCategories
    .slice(0, categoriesToCreate)
    .map((category, index) => ({
      ...category,
      count:
        Math.floor(participants / categoriesToCreate) +
        (index < participants % categoriesToCreate ? 1 : 0),
    }))

  return mealOverviewSchema.parse({
    ...MEAL_OVERVIEW,
    termLabel: "Dlouhý ukázkový termín",
    startDate,
    endDate,
    participants,
    days: daysBetween(startDate, endDate).map((date) => ({
      date,
      total: participants,
      categories: selectedCategories,
    })),
    notes: [],
  })
}

/** The full supported set, deliberately shuffled across days for responsive and ordering checks. */
export const MEAL_OVERVIEW_ALL_CATEGORIES: MealOverview = mealOverviewSchema.parse({
  ...MEAL_OVERVIEW,
  participants: 12,
  notes: [],
  days: [
    {
      date: "2027-07-04",
      total: 12,
      categories: allDietCategories.slice(0, 8).reverse(),
    },
    {
      date: "2027-07-05",
      total: 15,
      categories: allDietCategories.slice(8).reverse(),
    },
    {
      date: "2027-07-06",
      total: 9,
      categories: allDietCategories.slice().reverse(),
    },
  ],
})

/** A compact, basic-only term exercises an empty diet union. */
export const MEAL_OVERVIEW_BASIC_ONLY: MealOverview = mealOverviewSchema.parse({
  ...MEAL_OVERVIEW,
  notes: [],
  days: MEAL_OVERVIEW.days.map((day) => ({
    ...day,
    categories: [{ diets: [], count: day.total }],
  })),
})

/** A single day with one basic category and no participant notes. */
export const MEAL_OVERVIEW_ONE_DAY: MealOverview = mealOverviewSchema.parse({
  ...MEAL_OVERVIEW_BASIC_ONLY,
  startDate: "2027-07-04",
  endDate: "2027-07-04",
  days: [MEAL_OVERVIEW_BASIC_ONLY.days[0]!],
})

/** A category can exist without a basic-meal column. */
export const MEAL_OVERVIEW_NO_BASIC: MealOverview = mealOverviewSchema.parse({
  ...MEAL_OVERVIEW,
  notes: [],
  days: MEAL_OVERVIEW.days.map((day) => ({
    ...day,
    categories: [{ diets: ["vegan"], count: day.total }],
  })),
})

/** Many notes, one of them long, to check the notes column. */
export const MEAL_OVERVIEW_MANY_NOTES: MealOverview = mealOverviewSchema.parse({
  ...MEAL_OVERVIEW,
  notes: Array.from({ length: 8 }, (_, i) => ({
    registrationId: uuid(610 + i),
    firstName: i === 0 ? "Bohumila-Alexandra" : "Jakub",
    lastName: i === 0 ? "Novotná-Svobodová z Hradce Králové" : `Dvořák ${i}`,
    note:
      i === 0
        ? "Alergie na ořechy, sezam a korýše; stopy nevadí, ale prosíme o oddělené nádobí a samostatně připravované jídlo bez křížové kontaminace."
        : "Bez ryb.",
  })),
})
