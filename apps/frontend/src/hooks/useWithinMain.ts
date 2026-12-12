import { createContext, useContext } from "react"

// A page has one <main>. Layouts that render a route outlet inside their own
// <main> say so here, so an error page shown in that outlet does not open a
// second, nested one (axe: landmark-main-is-top-level).
export const WithinMainContext = createContext(false)

/** Whether a <main> already surrounds this content. */
export function useWithinMain() {
  return useContext(WithinMainContext)
}
