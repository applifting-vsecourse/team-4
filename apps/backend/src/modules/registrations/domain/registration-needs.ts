export type TransportChoice = 'own' | 'shared';
export type DietChoice =
  'vegetarian' | 'vegan' | 'gluten_free' | 'lactose_free';

export const TRANSPORT_CHOICES: readonly TransportChoice[] = ['own', 'shared'];
export const DIET_CHOICES: readonly DietChoice[] = [
  'vegetarian',
  'vegan',
  'gluten_free',
  'lactose_free',
];

export const TRANSPORT_NOTE_MAX = 500;
export const DIET_NOTE_MAX = 500;
export const HEALTH_MAX = 2000;

/** The two journeys of a stay (S5-03). */
export type TransportDirection = 'there' | 'back';
export const TRANSPORT_DIRECTIONS: readonly TransportDirection[] = [
  'there',
  'back',
];

/**
 * Transport, diet and health (F63), once for the whole registration.
 * Transport is chosen each way and required on a new registration (S5-03);
 * null only on one received before it was asked. The rest is optional: empty
 * text and no choice mean "not provided", which is never the same as an
 * explicit "Bez omezení".
 */
export type RegistrationNeeds = {
  transportThere: TransportChoice | null;
  transportThereNote: string;
  transportBack: TransportChoice | null;
  transportBackNote: string;
  /** Explicit "Bez omezení"; never together with a diet choice. */
  hasNoDietRestriction: boolean;
  /** In the order of DIET_CHOICES, without repeats. */
  diet: DietChoice[];
  dietNote: string;
  health: string;
};

export const NO_NEEDS: RegistrationNeeds = {
  transportThere: null,
  transportThereNote: '',
  transportBack: null,
  transportBackNote: '',
  hasNoDietRestriction: false,
  diet: [],
  dietNote: '',
  health: '',
};

/** Shared transport both ways and nothing else: the usual new registration. */
export const SHARED_TRANSPORT: RegistrationNeeds = {
  ...NO_NEEDS,
  transportThere: 'shared',
  transportBack: 'shared',
};

/** Trimmed text and the diet in a fixed order, so equal input compares equal. */
export const normalizeNeeds = (
  needs: RegistrationNeeds,
): RegistrationNeeds => ({
  transportThere: needs.transportThere,
  transportThereNote: needs.transportThereNote.trim(),
  transportBack: needs.transportBack,
  transportBackNote: needs.transportBackNote.trim(),
  hasNoDietRestriction: needs.hasNoDietRestriction,
  diet: DIET_CHOICES.filter((choice) => needs.diet.includes(choice)),
  dietNote: needs.dietNote.trim(),
  health: needs.health.trim(),
});

export const sameNeeds = (
  a: RegistrationNeeds,
  b: RegistrationNeeds,
): boolean =>
  JSON.stringify(normalizeNeeds(a)) === JSON.stringify(normalizeNeeds(b));

/** The needs columns of a registration row, as the API returns them. */
export const needsOf = (row: RegistrationNeeds): RegistrationNeeds => ({
  transportThere: row.transportThere,
  transportThereNote: row.transportThereNote,
  transportBack: row.transportBack,
  transportBackNote: row.transportBackNote,
  hasNoDietRestriction: row.hasNoDietRestriction,
  diet: row.diet,
  dietNote: row.dietNote,
  health: row.health,
});

export const needsSelect = {
  transportThere: true,
  transportThereNote: true,
  transportBack: true,
  transportBackNote: true,
  hasNoDietRestriction: true,
  diet: true,
  dietNote: true,
  health: true,
} as const;

/** Both ways chosen, as a new registration requires (S5-03). */
export const hasTransport = (needs: RegistrationNeeds): boolean =>
  needs.transportThere !== null && needs.transportBack !== null;

/** A way that was chosen is changed, never cleared (S5-03). */
export const clearsTransport = (
  original: Pick<RegistrationNeeds, 'transportThere' | 'transportBack'>,
  proposed: Pick<RegistrationNeeds, 'transportThere' | 'transportBack'>,
): boolean =>
  (original.transportThere !== null && proposed.transportThere === null) ||
  (original.transportBack !== null && proposed.transportBack === null);
