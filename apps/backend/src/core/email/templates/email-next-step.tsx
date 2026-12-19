import * as React from 'react';
import { Section, Text } from 'react-email';
import { EmailButton } from './email-layout';

/**
 * What the recipient should do now, right under the opening: one sentence
 * and the single primary button of the message. `note` explains the link
 * (its validity), never a second action; `children` carry what the step
 * needs below the button, such as the bank transfer details of a payment.
 */
export const EmailNextStep = ({
  text,
  action,
  note,
  children,
}: {
  text: string;
  action: { href: string; label: string };
  note?: string;
  children?: React.ReactNode;
}): React.JSX.Element => (
  <Section className="bg-secondary rounded-card p-4 mt-4">
    <Text className="text-base font-semibold leading-6 text-secondary-foreground m-0 mb-4">
      {text}
    </Text>
    <EmailButton href={action.href}>{action.label}</EmailButton>
    {note ? (
      <Text className="text-secondary-foreground text-xs leading-5 mt-3 mb-0">
        {note}
      </Text>
    ) : null}
    {children}
  </Section>
);
