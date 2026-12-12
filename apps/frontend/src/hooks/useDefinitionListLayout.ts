import { createContext, useContext } from "react"

export type DefinitionListLayout = "inline" | "stacked" | "grid"

export const DefinitionListLayoutContext = createContext<DefinitionListLayout>("inline")

/** The layout of the `DefinitionList` around a row. */
export function useDefinitionListLayout() {
  return useContext(DefinitionListLayoutContext)
}
