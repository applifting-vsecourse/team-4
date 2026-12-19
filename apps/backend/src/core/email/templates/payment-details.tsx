import * as React from 'react';
import { Img, Section, Text } from 'react-email';
import { QR_CID } from '../qr-code';
import { Row } from './email-row';
import { formatBankAccount, formatPragueDate } from './format';

export interface PaymentBank {
  prefix: string | null;
  number: string;
  bankCode: string;
  variableSymbol: string;
  reminderAt: Date | null;
}

/**
 * The bank transfer details inside the payment step, below its button. The
 * QR code serves another device; the written link a client that blocks
 * images or a reader who copies it.
 */
export const PaymentDetails = ({
  bank,
  payUrl,
  withQr,
  children,
}: {
  bank: PaymentBank;
  payUrl: string;
  withQr: boolean;
  /** Amount rows the transfer details follow, such as what was paid so far. */
  children?: React.ReactNode;
}): React.JSX.Element => (
  <Section className="mt-4">
    {children}
    <Row label="Číslo účtu" value={formatBankAccount(bank)} />
    <Row label="Variabilní symbol" value={bank.variableSymbol} />
    {bank.reminderAt ? (
      <Row
        label="Datum připomenutí platby"
        value={formatPragueDate(bank.reminderAt)}
      />
    ) : null}
    {withQr ? (
      <Img
        src={`cid:${QR_CID}`}
        width={128}
        height={128}
        alt="QR kód pro platbu"
        className="mt-3"
      />
    ) : null}
    <Text className="text-xs text-secondary-foreground leading-5 mt-2 mb-0">
      {withQr
        ? 'QR kód otevře stránku platby na jiném zařízení. Odkaz na platbu:'
        : 'Odkaz na platbu:'}
    </Text>
    <Text className="text-xs text-primary leading-5 break-all m-0">
      {payUrl}
    </Text>
  </Section>
);
