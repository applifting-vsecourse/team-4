import { InlineImage } from '@/core/email/interfaces/email-service.interface';

/**
 * The akc.io monogram (the frontend's favicon: a rounded tile on transparency,
 * 64 px for sharp rendering at 28 px), sent with the message itself.
 */
export const LOGO_CID = 'akcio-logo';

const LOGO_BASE64 = [
  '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',
  'AABJRU5ErkJggg==',
].join('');

/**
 * Mail clients cannot reach the app's own origin (localhost in development,
 * and images from a remote host are blocked by default), so the icon travels
 * as an inline attachment referenced by `cid:`.
 */
export const brandLogo: InlineImage = {
  cid: LOGO_CID,
  filename: 'akcio.png',
  contentType: 'image/png',
  content: Buffer.from(LOGO_BASE64, 'base64'),
};
