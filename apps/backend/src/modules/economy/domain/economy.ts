/** Bound of one amount, the same as a payment. */
export const MAX_EXPENSE_MINOR = 1_000_000_000;

/** What the economy overview adds up, all in haléře. */
export type EconomyTotals = {
  /** Σ confirmed terms of the event's registrations. */
  expectedIncomeMinor: number;
  /** Σ every recorded payment, those of later cancelled registrations included. */
  receivedMinor: number;
  /** Σ refunds already made. */
  refundedMinor: number;
  /** Σ recorded operating expenses already paid. */
  expensesMinor: number;
  /** Σ positive balances per registration; an overpayment lowers no other's. */
  outstandingMinor: number;
};

export type EconomySummary = EconomyTotals & {
  /** Received payments minus refunds made. */
  actualIncomeMinor: number;
  /** Expected income minus paid expenses; no forecast of future costs. */
  expectedResultMinor: number;
  /** Actual income minus paid expenses. */
  actualBalanceMinor: number;
};

/** What one registration owes and has paid, refunds already subtracted. */
export type RegistrationAmounts = { dueMinor: number; paidMinor: number };

export const outstandingMinor = (
  registrations: readonly RegistrationAmounts[],
): number =>
  registrations.reduce(
    (sum, { dueMinor, paidMinor }) => sum + Math.max(0, dueMinor - paidMinor),
    0,
  );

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

export type EventExpenseInput = EventExpenseFields & {
  /** One per attempt at the same content; a retry sends the same key. */
  submissionKey: string;
};

export type EventExpenseModel = EventExpenseFields & { id: string };

export type EventEconomy = {
  summary: EconomySummary;
  /** Newest first: by the day paid, then the latest recorded. */
  expenses: EventExpenseModel[];
};
