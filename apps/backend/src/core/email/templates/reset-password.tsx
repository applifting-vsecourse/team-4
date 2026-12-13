import { Heading, Section, Text } from 'react-email';
import { EmailButton, EmailLayout } from './email-layout';
import * as React from 'react';

export interface ResetPasswordProps {
  url: string;
}

export const ResetPassword = ({
  url,
}: ResetPasswordProps): React.JSX.Element => (
  <EmailLayout preview="Obnovení hesla v akc.io">
    <Heading className="text-2xl font-bold text-foreground mt-6 mb-0">
      Obnovení hesla
    </Heading>
    <Text className="text-foreground text-base leading-6 mt-4">
      Požádali jste o obnovení hesla k účtu v akc.io. Klikněte na tlačítko a
      nastavte si nové heslo. Odkaz platí 1 hodinu a jde použít jen jednou.
    </Text>
    <Section className="my-8">
      <EmailButton href={url}>Nastavit nové heslo</EmailButton>
    </Section>
    <Text className="text-muted-foreground text-sm leading-5">
      Pokud tlačítko nefunguje, zkopírujte tento odkaz do prohlížeče:
    </Text>
    <Text className="text-primary text-sm break-all">{url}</Text>
    <Text className="text-muted-foreground text-xs mt-6">
      Pokud jste o obnovení nežádali, můžete tento e-mail ignorovat. Vaše heslo
      zůstane stejné.
    </Text>
  </EmailLayout>
);

export default ResetPassword;
