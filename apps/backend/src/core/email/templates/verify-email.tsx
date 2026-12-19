import { Heading, Text } from 'react-email';
import { EmailLayout } from './email-layout';
import { EmailNextStep } from './email-next-step';
import * as React from 'react';

export interface VerifyEmailProps {
  url: string;
}

export const VERIFY_EMAIL_SUBJECT = 'Ověřte svůj e-mail v akc.io';

/** Sent when an organizer signs up; the link verifies the account's e-mail. */
export const VerifyEmail = ({ url }: VerifyEmailProps): React.JSX.Element => (
  <EmailLayout preview="Ověřte svůj e-mail a dokončete registraci v akc.io">
    <Heading className="text-2xl font-bold text-foreground mt-6 mb-0">
      Ověřte svůj e-mail
    </Heading>
    <Text className="text-foreground text-base leading-6 mt-4 mb-0">
      Děkujeme za registraci v akc.io. Zbývá potvrdit, že tato e-mailová adresa
      patří vám.
    </Text>
    <EmailNextStep
      text="Ověřte e-mail tlačítkem níže a dokončete registraci."
      action={{ href: url, label: 'Ověřit e-mail' }}
    />
    <Text className="text-muted-foreground text-sm leading-5 mt-6 mb-0">
      Pokud tlačítko nefunguje, zkopírujte tento odkaz do prohlížeče:
    </Text>
    <Text className="text-primary text-sm break-all mt-1">{url}</Text>
    <Text className="text-muted-foreground text-xs mt-6">
      Pokud jste si účet v akc.io nezakládali, můžete tento e-mail ignorovat.
    </Text>
  </EmailLayout>
);
