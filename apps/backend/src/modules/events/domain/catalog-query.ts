export type CatalogFilter = {
  q?: string;
  place?: string;
  /** Calendar dates, both ends included; either may be open. */
  from?: string;
  to?: string;
  open?: boolean;
};

/**
 * The position of an event in the catalog, which the cursor stores: the start
 * of its nearest term (`9999-12-31` without one), its name and its link id.
 */
export type CatalogPosition = {
  start: string;
  name: string;
  publicId: string;
};
