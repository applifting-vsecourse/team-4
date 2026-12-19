/** Bound of one amount, the same as a payment (S2-12). */
export const MAX_EXPENSE_MINOR = 1_000_000_000;

/** What the economy overview adds up, all in haléře (S6-01). */
export type EconomyTotals = {
  /** Σ confirmed terms of the event's registrations. */
  expectedIncomeMinor: number;
  /** Σ every recorded payment, those of later cancelled registrations included. */
  receivedMinor: number;
  /** Σ refunds already made. */
  refundedMinor: number;
  /** Σ recorded operating expenses already paid. */
  expensesMinor: number;
};

export type EconomySummary = EconomyTotals & {
  /** Received payments minus refunds made. */
  actualIncomeMinor: number;
  /** Expected income minus paid expenses; no forecast of future costs. */
  expectedResultMinor: number;
  /** Actual income minus paid expenses. */
  actualBalanceMinor: number;
};

/**
 * Expected and actual income are shown side by side, never added. Refunds
 * lower the actual income and are not deducted again as expenses.
 */
export const economySummary = (totals: EconomyTotals): EconomySummary => {
  const actualIncomeMinor = totals.receivedMinor - totals.refundedMinor;
  return {
    ...totals,
    actualIncomeMinor,
    expectedResultMinor: totals.expectedIncomeMinor - totals.expensesMinor,
    actualBalanceMinor: actualIncomeMinor - totals.expensesMinor,
  };
};

export type EventExpenseFields = {
  name: string;
  amountMinor: number;
  /** Calendar date the expense was paid, yyyy-MM-dd. */
  paidOn: string;
  note: string | null;
};

export type EventExpenseModel = EventExpenseFields & { id: string };

export type EventEconomy = {
  summary: EconomySummary;
  /** Newest first: by the day paid, then the latest recorded. */
  expenses: EventExpenseModel[];
};
