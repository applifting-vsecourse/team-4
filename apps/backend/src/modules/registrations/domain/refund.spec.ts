import { netPaidMinor } from '@/modules/registrations/domain/managed-registration';
import {
  isSameRefund,
  refundableMinor,
} from '@/modules/registrations/domain/refund';

describe('refundableMinor', () => {
  it('is what the payments hold after the other refunds', () => {
    expect(
      refundableMinor(
        [{ amountMinor: 500_000 }, { amountMinor: 100_000 }],
        [{ amountMinor: 50_000 }],
      ),
    ).toBe(550_000);
  });

  it('is zero without a payment', () => {
    expect(refundableMinor([], [])).toBe(0);
  });
});

describe('netPaidMinor', () => {
  it('subtracts refunds from the received payments', () => {
    expect(
      netPaidMinor([{ amountMinor: 500_000 }], [{ amountMinor: 50_000 }]),
    ).toBe(450_000);
  });
});

describe('isSameRefund', () => {
  const stored = {
    registrationId: 'r1',
    amountMinor: 1_000,
    refundedOn: new Date('2026-10-05T00:00:00Z'),
    note: null,
  };
  const input = {
    submissionKey: 'k',
    amountMinor: 1_000,
    refundedOn: '2026-10-05',
    note: null,
  };

  it('matches the same content', () => {
    expect(isSameRefund(stored, 'r1', input)).toBe(true);
  });

  it('differs by amount, registration or note', () => {
    expect(isSameRefund(stored, 'r1', { ...input, amountMinor: 2_000 })).toBe(
      false,
    );
    expect(isSameRefund(stored, 'r2', input)).toBe(false);
    expect(isSameRefund(stored, 'r1', { ...input, note: 'x' })).toBe(false);
  });
});
