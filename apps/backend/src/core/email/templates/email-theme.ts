import { TailwindConfig } from 'react-email';

/**
 * Brand G for e-mails (S5-T03-2): the app's light tokens under the same
 * names, so a template reads like the app (`bg-background`, `text-primary`).
 * Hex values converted from the app's oklch tokens, because mail clients do
 * not understand oklch. Mail has no dark theme of its own: the light palette
 * is what every client starts from.
 */
export const EMAIL_COLORS = {
  background: '#faf4eb',
  card: '#fffdf9',
  foreground: '#16261b',
  'muted-foreground': '#4b503d',
  border: '#e4dbcd',
  primary: '#185b37',
  'primary-foreground': '#fbf9f0',
  secondary: '#def2d9',
  'secondary-foreground': '#0e492a',
  success: '#166534',
  warning: '#c2410c',
  destructive: '#b91c1c',
} as const;

export const EMAIL_TAILWIND: TailwindConfig = {
  theme: {
    extend: {
      colors: EMAIL_COLORS,
      fontFamily: {
        // DM Sans where the reader has it; the system sans everywhere else.
        sans: [
          '"DM Sans"',
          '-apple-system',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      borderRadius: { card: '14px' },
    },
  },
};
