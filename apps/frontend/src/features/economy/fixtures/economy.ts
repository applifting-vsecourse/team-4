import {
  eventEconomySchema,
  type EconomySummary,
  type EventEconomy,
  type Expense,
} from "@/features/economy/api/economySchemas"

const uuid = (n: number) => `0190c0de-0000-7000-8000-${String(n).padStart(12, "0")}`

/** The check example: obligation 8 000 Kč, paid 5 000 Kč, refunded 500 Kč. */
export const INCOME = {
  expectedIncomeMinor: 800_000,
  receivedMinor: 500_000,
  refundedMinor: 50_000,
  outstandingMinor: 350_000,
}

export const EXPENSES: Expense[] = [
  {
    id: uuid(901),
    name: "Pronájem chaty",
    amountMinor: 150_000,
    paidOn: "2027-03-20",
    note: "Záloha na turnus 1",
  },
  { id: uuid(902), name: "Nákup potravin", amountMinor: 50_000, paidOn: "2027-03-12", note: null },
]

/** Derives the summary as the server does. */
export function summaryOf(income: typeof INCOME, expenses: Expense[]): EconomySummary {
  const expensesMinor = expenses.reduce((sum, expense) => sum + expense.amountMinor, 0)
  const actualIncomeMinor = income.receivedMinor - income.refundedMinor
  return {
    ...income,
    actualIncomeMinor,
    expensesMinor,
    expectedResultMinor: income.expectedIncomeMinor - expensesMinor,
    actualBalanceMinor: actualIncomeMinor - expensesMinor,
  }
}

export function makeEventEconomy(
  expenses: Expense[] = EXPENSES,
  income: typeof INCOME = INCOME,
): EventEconomy {
  return eventEconomySchema.parse({ summary: summaryOf(income, expenses), expenses })
}
