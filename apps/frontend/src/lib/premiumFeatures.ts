/** What Premium unlocks, by the backend's feature, in the order the price list shows it. */
export const PREMIUM_FEATURE_NAMES = {
  room_proposals: "Návrhy pokojů",
  transport_lists: "Dopravní seznamy a tisk",
  meal_reports: "Výstupy pro kuchyň",
  economics: "Ekonomika a výdaje",
} as const

export type PremiumFeature = keyof typeof PREMIUM_FEATURE_NAMES
