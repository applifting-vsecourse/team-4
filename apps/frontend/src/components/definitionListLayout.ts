import { createContext } from "react"

export type DefinitionListLayout = "inline" | "stacked" | "grid"

// The list's layout, read by each of its rows.
export const DefinitionListLayoutContext = createContext<DefinitionListLayout>("inline")
