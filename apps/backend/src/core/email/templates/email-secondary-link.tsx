import * as React from 'react';
import { Link, Text } from 'react-email';

/**
 * A link below the message, for when the primary button goes elsewhere (to
 * the payment): a sentence ending in the link, and what the link needs.
 */
export const EmailSecondaryLink = ({
  text,
  href,
  label,
  note,
}: {
  text: string;
  href: string;
  label: string;
  note: string;
}): React.JSX.Element => (
  <>
    <Text className="text-sm text-foreground leading-5 mt-6 mb-0">
      {`${text} `}
      <Link href={href} className="text-primary underline">
        {label}
      </Link>
      .
    </Text>
    <Text className="text-muted-foreground text-xs leading-5 mt-1 mb-0">
      {note}
    </Text>
  </>
);
