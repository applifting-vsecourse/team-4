import {
  decodeCursor,
  encodeCursor,
  pageLimit,
  splitPage,
} from '@/shared/pagination/page-cursor';
import { BadRequestException } from '@nestjs/common';

const parse = (value: unknown): { n: number } | null =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { n?: unknown }).n === 'number'
    ? { n: (value as { n: number }).n }
    : null;

describe('page cursor', () => {
  it('round-trips a position', () => {
    expect(decodeCursor(encodeCursor({ n: 3 }), parse)).toEqual({ n: 3 });
  });

  it.each([
    '%%%',
    encodeCursor({ x: 1 }),
    Buffer.from('nope').toString('base64url'),
  ])('refuses %s', (cursor) => {
    expect(() => decodeCursor(cursor, parse)).toThrow(BadRequestException);
  });

  it('cuts the page size to the maximum and defaults it', () => {
    const size = { default: 10, max: 20 };
    expect(pageLimit(undefined, size)).toBe(10);
    expect(pageLimit(5, size)).toBe(5);
    expect(pageLimit(99, size)).toBe(20);
  });

  it('tells a further page from the extra row', () => {
    expect(splitPage([1, 2, 3], 2)).toEqual({ page: [1, 2], hasMore: true });
    expect(splitPage([1, 2], 2)).toEqual({ page: [1, 2], hasMore: false });
  });
});

describe('catalog cursor size', () => {
  it('stays inside the accepted length for the longest event name', () => {
    const cursor = encodeCursor({
      start: '9999-12-31',
      name: '😀'.repeat(200),
      publicId: 'a'.repeat(32),
    });
    expect(cursor.length).toBeLessThanOrEqual(2000);
  });
});
