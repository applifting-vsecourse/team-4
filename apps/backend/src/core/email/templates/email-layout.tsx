import * as React from 'react';
import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Tailwind,
  Text,
} from 'react-email';
import { EmailBrand } from './email-brand';
import { EMAIL_COLORS, EMAIL_TAILWIND } from './email-theme';

/**
 * The frame of every akc.io e-mail in brand G: a sand page, a light card
 * with the monogram and the wordmark, and the footer.
 *
 * The palette is declared light only: Apple Mail then keeps the brand colours
 * in a dark mailbox instead of recolouring them partially, and clients that
 * invert anyway (Gmail, Outlook) get an explicit colour on every text and
 * surface to invert from.
 */
export const EmailLayout = ({
  preview,
  children,
}: {
  preview: string;
  children: React.ReactNode;
}): React.JSX.Element => (
  <Html lang="cs">
    <Head>
      <meta name="color-scheme" content="light" />
      <meta name="supported-color-schemes" content="light" />
    </Head>
    <Preview>{preview}</Preview>
    <Tailwind config={EMAIL_TAILWIND}>
      <Body className="bg-background font-sans py-6">
        <Container className="bg-card border-solid border border-border rounded-card mx-auto p-6 max-w-xl">
          <EmailBrand />
          {children}
          <EmailRule className="my-4" />
          <Text className="text-muted-foreground text-xs m-0">© akc.io</Text>
        </Container>
      </Body>
    </Tailwind>
  </Html>
);

/**
 * A divider in the border colour. react-email's `Hr` draws its own grey
 * `border-top` inline, which a class cannot override.
 */
export const EmailRule = ({
  className,
}: {
  className?: string;
}): React.JSX.Element => (
  <Hr
    className={className}
    style={{ borderTop: `1px solid ${EMAIL_COLORS.border}` }}
  />
);

/** The one action of an e-mail: a green pill across the card. */
export const EmailButton = ({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}): React.JSX.Element => (
  <Button
    href={href}
    className="bg-primary text-primary-foreground font-semibold rounded-full px-6 py-3 box-border block w-full text-center"
  >
    {children}
  </Button>
);
