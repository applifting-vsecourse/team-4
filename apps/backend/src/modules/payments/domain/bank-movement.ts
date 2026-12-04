/**
 * A bank movement in the organization (#573): the account of the statement it
 * came from and the bank's id of the movement. The same statement imported
 * into several events gives each its own copy of the movement; only one of
 * them may be credited.
 */
export type MovementIdentity = {
  /** Null for a movement imported before the account was read. */
  sourceAccount: string | null;
  bankTransactionId: string;
};

/**
 * Two copies of one movement. A bank's id alone never joins movements of two
 * known accounts; a movement without an account is taken as the same as any
 * other with its id, so it can't be credited twice across the change.
 */
export const isSameMovement = (
  a: MovementIdentity,
  b: MovementIdentity,
): boolean =>
  a.bankTransactionId === b.bankTransactionId &&
  (a.sourceAccount === null ||
    b.sourceAccount === null ||
    a.sourceAccount === b.sourceAccount);
