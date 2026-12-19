import * as React from 'react';
import { Section, Text } from 'react-email';
import { UpdateChange } from '@/modules/registrations/domain/participant-update';
import { EmailRule } from './email-layout';
import { EmailSectionTitle } from './email-section-title';

/**
 * How the two values of a change read: a made change has a new value, a
 * request a requested one, and a rejected request keeps the old value while
 * the requested one is named as rejected, never as "new".
 */
export type ChangeWording = 'made' | 'requested' | 'rejected';

const WORDING: Record<
  ChangeWording,
  {
    title: string;
    original: string;
    proposed: string;
    valid: 'original' | 'proposed';
  }
> = {
  made: {
    title: 'Provedené změny',
    original: 'Dosud',
    proposed: 'Nově',
    valid: 'proposed',
  },
  requested: {
    title: 'Požadované změny',
    original: 'Dosud',
    proposed: 'Požadováno',
    valid: 'original',
  },
  rejected: {
    title: 'Zamítnuté změny',
    original: 'Zůstává',
    proposed: 'Požadováno a zamítnuto',
    valid: 'original',
  },
};

/** The value that holds after the message reads stronger than the other. */
const tone = (valid: boolean): string =>
  valid ? 'text-foreground' : 'text-muted-foreground';

export const UpdateChanges = ({
  wording,
  changes,
}: {
  wording: ChangeWording;
  changes: UpdateChange[];
}): React.JSX.Element | null => {
  if (changes.length === 0) return null;
  const words = WORDING[wording];
  return (
    <>
      <EmailSectionTitle>{words.title}</EmailSectionTitle>
      {changes.map((change, index) => (
        <Section
          key={index}
          className="border-solid border-0 border-t border-border py-2"
        >
          <Text className="m-0 text-sm font-semibold text-foreground">
            {change.label}
          </Text>
          <Text className={`m-0 text-sm ${tone(words.valid === 'original')}`}>
            {`${words.original}: ${change.original}`}
          </Text>
          <Text className={`m-0 text-sm ${tone(words.valid === 'proposed')}`}>
            {`${words.proposed}: ${change.proposed}`}
          </Text>
        </Section>
      ))}
      <EmailRule className="my-0" />
    </>
  );
};
