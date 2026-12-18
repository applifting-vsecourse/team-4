import * as React from 'react';
import { Text } from 'react-email';
import { PaymentOverview } from '@/modules/registrations/domain/payment-overview';
import { Row } from './email-row';
import { formatMoney } from './format';

/**
 * The amounts of a participant e-mail, worded as in the app (S5-02): a
 * preliminary price before confirmation, the confirmed price, what was paid
 * and what remains after it. What to do about them is the message's next
 * step (`nextStep`), so the rows carry no advice of their own.
 */
export const PaymentOverviewRows = ({
  overview,
  paidLabel = 'Zaplaceno',
}: {
  overview: PaymentOverview;
  /** "Zaplaceno celkem" where one payment is listed above the total. */
  paidLabel?: string;
}): React.JSX.Element => {
  if (overview.kind === 'cancelled') {
    return (
      <>
        <Text className="text-sm font-semibold text-foreground leading-5 m-0">
          Účast zrušena
        </Text>
        {overview.overpaidMinor > 0 ? (
          <Row
            label="Přeplatek"
            value={formatMoney(overview.overpaidMinor)}
            strong
          />
        ) : null}
      </>
    );
  }
  if (overview.kind === 'preliminary') {
    return (
      <Row
        label="Předběžná cena vybraných termínů"
        value={formatMoney(overview.priceMinor)}
      />
    );
  }
  const { dueMinor, paidMinor, remainingMinor, overpaidMinor } = overview;
  if (dueMinor === 0 && paidMinor === 0) {
    return (
      <Text className="text-sm font-semibold text-foreground leading-5 m-0">
        Potvrzená účast je zdarma, nic neplatíte.
      </Text>
    );
  }
  return (
    <>
      <Row label="Cena potvrzených termínů" value={formatMoney(dueMinor)} />
      <Row label={paidLabel} value={formatMoney(paidMinor)} />
      {overpaidMinor > 0 ? (
        <Row label="Přeplatek" value={formatMoney(overpaidMinor)} strong />
      ) : (
        <Row
          label="Zbývá zaplatit"
          value={formatMoney(remainingMinor)}
          strong
        />
      )}
    </>
  );
};
