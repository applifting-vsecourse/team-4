import { economySummary } from '@/modules/economy/domain/economy';

describe('economySummary', () => {
  it('follows the check example: obligation 8 000, paid 5 000, refunded 500, expenses 2 000', () => {
    expect(
      economySummary({
        expectedIncomeMinor: 800_000,
        receivedMinor: 500_000,
        refundedMinor: 50_000,
        expensesMinor: 200_000,
      }),
    ).toEqual({
      expectedIncomeMinor: 800_000,
      receivedMinor: 500_000,
      refundedMinor: 50_000,
      expensesMinor: 200_000,
      actualIncomeMinor: 450_000,
      expectedResultMinor: 600_000,
      actualBalanceMinor: 250_000,
    });
  });

  it('keeps stored money when nothing is confirmed', () => {
    const summary = economySummary({
      expectedIncomeMinor: 0,
      receivedMinor: 100_000,
      refundedMinor: 0,
      expensesMinor: 30_000,
    });
    expect(summary.actualIncomeMinor).toBe(100_000);
    expect(summary.expectedResultMinor).toBe(-30_000);
    expect(summary.actualBalanceMinor).toBe(70_000);
  });

  it('is negative when expenses exceed the income', () => {
    expect(
      economySummary({
        expectedIncomeMinor: 10_000,
        receivedMinor: 0,
        refundedMinor: 0,
        expensesMinor: 25_000,
      }).actualBalanceMinor,
    ).toBe(-25_000);
  });
});
