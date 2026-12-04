import {
  isSameMovement,
  MovementIdentity,
} from '@/modules/payments/domain/bank-movement';

describe('isSameMovement', () => {
  const movement = (
    sourceAccount: string | null,
    bankTransactionId = '26001',
  ): MovementIdentity => ({
    sourceAccount,
    bankTransactionId,
  });

  it('joins the copies of a movement from one account', () => {
    expect(
      isSameMovement(movement('2001234567/2010'), movement('2001234567/2010')),
    ).toBe(true);
  });

  it('keeps the same bank id of two accounts apart', () => {
    expect(
      isSameMovement(
        movement('2001234567/2010'),
        movement('19-2000145399/0800'),
      ),
    ).toBe(false);
  });

  it('keeps different ids of one account apart', () => {
    expect(
      isSameMovement(
        movement('2001234567/2010'),
        movement('2001234567/2010', '26002'),
      ),
    ).toBe(false);
  });

  it('takes a movement without an account as the same as any with its id', () => {
    expect(isSameMovement(movement(null), movement('2001234567/2010'))).toBe(
      true,
    );
    expect(isSameMovement(movement('19-2000145399/0800'), movement(null))).toBe(
      true,
    );
    expect(isSameMovement(movement(null), movement(null))).toBe(true);
    expect(isSameMovement(movement(null), movement(null, '26002'))).toBe(false);
  });
});
