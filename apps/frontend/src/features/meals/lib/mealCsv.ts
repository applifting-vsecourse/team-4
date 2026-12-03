import type { MealOverview } from "@/features/meals/api/mealSchemas"
import { categoryCount, categoryLabel, mealColumns } from "@/features/meals/lib/mealCategories"

// Semicolons, CRLF and a UTF-8 byte order mark: what a Czech spreadsheet editor
// opens as separate columns with intact diacritics.
const SEPARATOR = ";"
const LINE_END = "\r\n"
const BYTE_ORDER_MARK = "\uFEFF"

export const MEAL_CSV_TYPE = "text/csv;charset=utf-8"

// A leading =, +, - or @ would make the editor read the event's own text as a formula.
const FORMULA_START = /^[=+\-@\t\r]/

const cell = (value: string | number) => {
  if (typeof value === "number") return String(value)
  const text = FORMULA_START.test(value) ? `'${value}` : value
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/**
 * The daily counts exactly as the table shows them: the same days, columns and
 * totals, with full category names. Only counts, never names or notes.
 */
export function mealCsv(overview: MealOverview, eventName: string) {
  const columns = mealColumns(overview)
  const header = ["Akce", "Termín", "Datum", ...columns.map(categoryLabel), "Celkem osob"]
  const rows = overview.days.map((day) => [
    eventName,
    overview.termLabel,
    day.date,
    ...columns.map((column) => categoryCount(day, column)),
    day.total,
  ])
  return (
    BYTE_ORDER_MARK +
    [header, ...rows].map((row) => row.map(cell).join(SEPARATOR)).join(LINE_END) +
    LINE_END
  )
}

const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

/** E.g. "stravovani-letni-tabor-2027-turnus-1-2027-07-04.csv". */
export const mealCsvFileName = (overview: MealOverview, eventName: string) =>
  `${["stravovani", slug(eventName), slug(overview.termLabel), overview.startDate]
    .filter(Boolean)
    .join("-")}.csv`
