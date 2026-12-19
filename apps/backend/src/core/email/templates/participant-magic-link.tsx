import { Heading, Text } from 'react-email';
import { EmailLayout } from './email-layout';
import { EmailNextStep } from './email-next-step';
import * as React from 'react';

export interface ParticipantMagicLinkProps {
  url: string;
}

export const ParticipantMagicLink = ({
  url,
}: ParticipantMagicLinkProps): React.JSX.Element => (
  <EmailLayout preview="Přihlašovací odkaz do akc.io">
    <Heading className="text-2xl font-bold text-foreground mt-6 mb-0">
      Přihlašovací odkaz
    </Heading>
    <Text className="text-foreground text-base leading-6 mt-4 mb-0">
      Vyžádali jste si odkaz, kterým se přihlásíte ke svým přihláškám v akc.io.
    </Text>
    <EmailNextStep
      text="Klikněte na tlačítko a uvidíte své přihlášky."
      action={{ href: url, label: 'Zobrazit moje přihlášky' }}
      note="Odkaz platí 15 minut a jde použít jen jednou."
    />
    <Text className="text-muted-foreground text-sm leading-5 mt-6 mb-0">
      Pokud tlačítko nefunguje, zkopírujte tento odkaz do prohlížeče:
    </Text>
    <Text className="text-primary text-sm break-all mt-1">{url}</Text>
    <Text className="text-muted-foreground text-xs mt-6">
      Pokud jste o odkaz nežádali, můžete tento e-mail ignorovat. Nikdo se bez
      něj k vašim přihláškám nedostane.
    </Text>
  </EmailLayout>
);
