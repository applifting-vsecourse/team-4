import type { TripDirection } from "@/features/transport/api/transportSchemas"

/** How the page and the printout name a direction (S5-03). */
export const DIRECTION_TITLES: Record<TripDirection, string> = {
  there: "Cesta tam",
  back: "Cesta zpět",
}
