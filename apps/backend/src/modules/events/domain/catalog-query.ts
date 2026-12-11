import { PublicRegistrationStatus } from '@/modules/events/domain/event';

export type CatalogFilter = {
  q?: string;
  place?: string;
  /** Calendar dates, both ends included; either may be open. */
  from?: string;
  to?: string;
  open?: boolean;
};

/** What ordering and filtering read of a published event; no photos, no labels. */
export type CatalogRow = {
  publicId: string;
  name: string;
  organizationName: string;
  location: string;
  registrationStatus: PublicRegistrationStatus;
  terms: { startDate: string; endDate: string }[];
};

/** Where the position of an event without a term sorts: after every dated one. */
const NO_TERM_START = '9999-12-31';

/** Same folding as the frontend search: case and diacritics are ignored. */
export const normalizeSearch = (value: string | undefined): string =>
  (value ?? '')
    .trim()
    .toLocaleLowerCase('cs-CZ')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');

/**
 * Whether the event is in the result of the filters. A period matches when at
 * least one term shares a day with it, both end days included.
 */
export const matchesCatalog = (
  row: CatalogRow,
  filter: CatalogFilter,
): boolean => {
  const query = normalizeSearch(filter.q);
  const place = normalizeSearch(filter.place);
  const { from, to } = filter;
  return (
    (!query ||
      normalizeSearch(row.name).includes(query) ||
      normalizeSearch(row.organizationName).includes(query)) &&
    (!place || normalizeSearch(row.location).includes(place)) &&
    (!filter.open || row.registrationStatus === 'open') &&
    ((from === undefined && to === undefined) ||
      row.terms.some(
        (term) =>
          (to === undefined || term.startDate <= to) &&
          (from === undefined || term.endDate >= from),
      ))
  );
};

/** The position of an event in the catalog; the cursor stores exactly this. */
export type CatalogPosition = {
  /** Start of the nearest term. */
  start: string;
  name: string;
  publicId: string;
};

export const positionOf = (
  row: Pick<CatalogRow, 'name' | 'publicId' | 'terms'>,
): CatalogPosition => ({
  start: row.terms.reduce<string>(
    (nearest, term) => (term.startDate < nearest ? term.startDate : nearest),
    NO_TERM_START,
  ),
  name: row.name,
  publicId: row.publicId,
});

/** Nearest term first, then by name, then by link id, so the order is total. */
export const comparePositions = (
  a: CatalogPosition,
  b: CatalogPosition,
): number =>
  a.start.localeCompare(b.start) ||
  a.name.localeCompare(b.name, 'cs') ||
  a.publicId.localeCompare(b.publicId);

/** The rows after `after` (all of them without one), in catalog order. */
export const orderedAfter = <T extends CatalogRow>(
  rows: T[],
  after?: CatalogPosition,
): T[] =>
  rows
    .map((row) => ({ row, position: positionOf(row) }))
    .filter(({ position }) => !after || comparePositions(position, after) > 0)
    .sort((a, b) => comparePositions(a.position, b.position))
    .map(({ row }) => row);
