import { Heading, Section, Text } from 'react-email';
import { EmailButton, EmailLayout } from './email-layout';
import * as React from 'react';

export interface ParticipantMagicLinkProps {
  url: string;
}

export const ParticipantMagicLink = ({
  url,
}: ParticipantMagicLinkProps): React.JSX.Element => (
  <EmailLayout preview="Přihlašovací odkaz do akc.io">
    <Heading className="text-2xl font-bold text-foreground mt-6 mb-0">
      Vaše přihlášky v akc.io
    </Heading>
    <Text className="text-foreground text-base leading-6 mt-4">
      Klikněte na tlačítko a uvidíte své přihlášky. Odkaz platí 15 minut a jde
      použít jen jednou.
    </Text>
    <Section className="my-8">
      <EmailButton href={url}>Zobrazit moje přihlášky</EmailButton>
    </Section>
    <Text className="text-muted-foreground text-sm leading-5">
      Pokud tlačítko nefunguje, zkopírujte tento odkaz do prohlížeče:
    </Text>
    <Text className="text-primary text-sm break-all">{url}</Text>
    <Text className="text-muted-foreground text-xs mt-6">
      Pokud jste o odkaz nežádali, můžete tento e-mail ignorovat. Nikdo se bez
      něj k vašim přihláškám nedostane.
    </Text>
  </EmailLayout>
);

export default ParticipantMagicLink;
