import * as React from 'react';
import { Text } from 'react-email';

/** The title of a block of details below the opening of a message. */
export const EmailSectionTitle = ({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element => (
  <Text className="text-base font-semibold text-foreground mt-6 mb-1">
    {children}
  </Text>
);
