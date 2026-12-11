import {
  CatalogRow,
  matchesCatalog,
  orderedAfter,
  positionOf,
} from '@/modules/events/domain/catalog-query';

const row = (over: Partial<CatalogRow> = {}): CatalogRow => ({
  publicId: 'a',
  name: 'Tábor',
  organizationName: 'Skaut Praha',
  location: 'Podlesí',
  registrationStatus: 'open',
  terms: [{ startDate: '2027-07-01', endDate: '2027-07-07' }],
  ...over,
});

describe('matchesCatalog', () => {
  it('matches text ignoring case and diacritics', () => {
    expect(matchesCatalog(row(), { q: 'TABOR' })).toBe(true);
    expect(matchesCatalog(row(), { q: 'praha' })).toBe(true);
    expect(matchesCatalog(row(), { place: 'podlesi' })).toBe(true);
    expect(matchesCatalog(row(), { q: 'brno' })).toBe(false);
  });

  it('keeps only open events on request', () => {
    const closed = row({ registrationStatus: 'closed' });
    expect(matchesCatalog(closed, { open: true })).toBe(false);
    expect(matchesCatalog(closed, {})).toBe(true);
  });

  it('matches a period sharing a day with a term, ends included', () => {
    expect(matchesCatalog(row(), { from: '2027-07-07' })).toBe(true);
    expect(matchesCatalog(row(), { from: '2027-07-08' })).toBe(false);
    expect(matchesCatalog(row(), { to: '2027-07-01' })).toBe(true);
    expect(matchesCatalog(row(), { to: '2027-06-30' })).toBe(false);
    expect(matchesCatalog(row({ terms: [] }), { from: '2027-01-01' })).toBe(
      false,
    );
  });
});

describe('catalog order', () => {
  const rows = [
    row({ publicId: 'c', name: 'Čáp', terms: [] }),
    row({ publicId: 'b', name: 'Zima' }),
    row({ publicId: 'a', name: 'Álfa' }),
    row({
      publicId: 'd',
      name: 'Ráno',
      terms: [{ startDate: '2027-06-01', endDate: '2027-06-02' }],
    }),
  ];

  it('puts the nearest term first, then name, and no term last', () => {
    expect(orderedAfter(rows).map((r) => r.publicId)).toEqual([
      'd',
      'a',
      'b',
      'c',
    ]);
  });

  it('continues strictly after the last event of the previous page', () => {
    const after = positionOf(rows[2]);
    expect(orderedAfter(rows, after).map((r) => r.publicId)).toEqual([
      'b',
      'c',
    ]);
  });

  it('stays stable when the event the cursor points at disappears', () => {
    const after = positionOf(rows[2]);
    const withoutIt = rows.filter((r) => r.publicId !== 'a');
    expect(orderedAfter(withoutIt, after).map((r) => r.publicId)).toEqual([
      'b',
      'c',
    ]);
  });

  it('breaks a tie of start and name by link id', () => {
    const twins = [row({ publicId: 'y' }), row({ publicId: 'x' })];
    const ordered = orderedAfter(twins);
    expect(ordered.map((r) => r.publicId)).toEqual(['x', 'y']);
    expect(
      orderedAfter(twins, positionOf(ordered[0])).map((r) => r.publicId),
    ).toEqual(['y']);
  });
});
