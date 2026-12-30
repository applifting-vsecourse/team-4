import { z } from "zod"

export const expenseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  amountMinor: z.number().int(),
  paidOn: z.string(),
  note: z.string().nullable(),
})

/** Every sum is derived by the server in haléře; the client only shows them. */
export const economySummarySchema = z.object({
  /** Current obligation of the confirmed terms, the paid part included. */
  expectedIncomeMinor: z.number().int(),
  /** Every recorded payment, cancelled registrations included. */
  receivedMinor: z.number().int(),
  refundedMinor: z.number().int(),
  /** Received minus refunded. */
  actualIncomeMinor: z.number().int(),
  expensesMinor: z.number().int(),
  expectedResultMinor: z.number().int(),
  actualBalanceMinor: z.number().int(),
  /** Positive balances of the registrations, as in Platby. */
  outstandingMinor: z.number().int(),
})

export const eventEconomySchema = z.object({
  summary: economySummarySchema,
  /** Newest first. */
  expenses: z.array(expenseSchema),
})

export type Expense = z.infer<typeof expenseSchema>
export type EconomySummary = z.infer<typeof economySummarySchema>
export type EventEconomy = z.infer<typeof eventEconomySchema>
