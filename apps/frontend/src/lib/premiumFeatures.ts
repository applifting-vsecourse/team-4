/** What Premium unlocks, by the backend's feature, in the order the price list shows it. */
export const PREMIUM_FEATURE_NAMES = {
  room_proposals: "Návrhy pokojů",
  transport_lists: "Dopravní seznamy a tisk",
  meal_reports: "Výstupy pro kuchyň",
  economics: "Ekonomika a výdaje",
} as const

export type PremiumFeature = keyof typeof PREMIUM_FEATURE_NAMES

/**
 * Whether the event may use a feature now: `pending` while its plan loads,
 * `error` when that fails, never read as Free or as Premium.
 */
export type PremiumAccess = "pending" | "allowed" | "locked" | "error"

/** The event's page a locked feature sits on, where Tarif a platby leads back to. */
export type PremiumSection = "rooms" | "meals" | "transport" | "economy" | "settings"
