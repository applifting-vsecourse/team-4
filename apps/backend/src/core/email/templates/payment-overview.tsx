import * as React from 'react';
import { PaymentOverview } from '@/modules/registrations/domain/payment-overview';
import { Row } from './email-row';
import { formatMoney } from './format';

/**
 * Whether the amounts add anything to the message's next step (`nextStep`),
 * which already names the remaining amount, the overpayment, a free or a
 * cancelled participation. What is left: a preliminary price, and the price
 * and the payments behind a remaining amount or an overpayment.
 */
export const hasOverviewRows = (overview: PaymentOverview): boolean =>
  overview.kind === 'preliminary' ||
  (overview.kind === 'confirmed' && overview.paidMinor > 0);

/**
 * The amounts of a participant e-mail, worded as in the app (S5-02). The
 * result of them, what remains or was overpaid, is the next step's own text.
 */
export const PaymentOverviewRows = ({
  overview,
  paidLabel = 'Zaplaceno',
}: {
  overview: PaymentOverview;
  /** "Zaplaceno celkem" where the message reports one payment of several. */
  paidLabel?: string;
}): React.JSX.Element | null => {
  if (!hasOverviewRows(overview)) return null;
  if (overview.kind === 'preliminary') {
    return (
      <Row
        label="Předběžná cena vybraných termínů"
        value={formatMoney(overview.priceMinor)}
      />
    );
  }
  if (overview.kind !== 'confirmed') return null;
  return (
    <>
      <Row
        label="Cena potvrzených termínů"
        value={formatMoney(overview.dueMinor)}
      />
      <Row label={paidLabel} value={formatMoney(overview.paidMinor)} />
    </>
  );
};
