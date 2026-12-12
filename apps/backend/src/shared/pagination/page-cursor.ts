import { BadRequestException } from '@nestjs/common';

/**
 * An opaque continuation token: the position after the last row of a page, as
 * a small JSON object. A client only hands it back, never reads it.
 */
export const encodeCursor = (position: object): string =>
  Buffer.from(JSON.stringify(position), 'utf8').toString('base64url');

const invalidCursor = (): BadRequestException =>
  new BadRequestException({
    statusCode: 400,
    code: 'invalid_cursor',
    message: 'Pokračování seznamu není platné.',
  });

/** `parse` returns the typed position, or null for a shape it does not accept. */
export const decodeCursor = <T>(
  cursor: string,
  parse: (value: unknown) => T | null,
): T => {
  try {
    const parsed = parse(
      JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')),
    );
    if (parsed !== null) return parsed;
  } catch {
    // Falls through to the same refusal as a wrong shape.
  }
  throw invalidCursor();
};

/** One extra row is read to know whether another page follows. */
export const splitPage = <T>(
  rows: T[],
  limit: number,
): { page: T[]; hasMore: boolean } => ({
  page: rows.slice(0, limit),
  hasMore: rows.length > limit,
});

/** The requested size, or the default; never above the list's maximum. */
export const pageLimit = (
  requested: number | undefined,
  size: { default: number; max: number },
): number => Math.min(requested ?? size.default, size.max);
