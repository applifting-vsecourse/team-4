import * as React from 'react';
import { Img, Section, Text } from 'react-email';
import { UpdatePayment } from '@/modules/registrations/domain/participant-update';
import { QR_CID } from '../qr-code';
import { Row } from './email-row';
import { EmailSectionTitle } from './email-section-title';
import { formatBankAccount, formatPragueDate } from './format';

/**
 * The bank transfer details of a debt, below the message. The payment page
 * opens from the button at the top; the QR code serves another device and the
 * written link a client that blocks images or a reader who copies it.
 */
export const PaymentDetails = ({
  bank,
  payUrl,
}: {
  bank: NonNullable<UpdatePayment['bank']>;
  payUrl: string;
}): React.JSX.Element => (
  <>
    <EmailSectionTitle>Platební údaje</EmailSectionTitle>
    <Row label="Číslo účtu" value={formatBankAccount(bank)} />
    <Row label="Variabilní symbol" value={bank.variableSymbol} />
    {bank.reminderAt ? (
      <Row
        label="Datum připomenutí platby"
        value={formatPragueDate(new Date(bank.reminderAt))}
      />
    ) : null}
    <Section className="mt-3">
      <Img
        src={`cid:${QR_CID}`}
        width={128}
        height={128}
        alt="QR kód pro platbu"
      />
      <Text className="text-xs text-muted-foreground leading-5 mt-2 mb-0">
        QR kód otevře stránku platby na jiném zařízení. Odkaz na platbu:
      </Text>
      <Text className="text-xs text-primary leading-5 break-all m-0">
        {payUrl}
      </Text>
    </Section>
  </>
);
