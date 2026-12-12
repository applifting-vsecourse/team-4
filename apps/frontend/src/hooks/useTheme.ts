import { createContext, useContext, type Dispatch, type SetStateAction } from "react"

export type Theme = "light" | "dark" | "system"
export type ResolvedTheme = Exclude<Theme, "system">

type ThemeContextValue = {
  theme: Theme
  resolvedTheme: ResolvedTheme
  systemTheme: ResolvedTheme
  setTheme: Dispatch<SetStateAction<Theme>>
}

const DEFAULT_THEME: ThemeContextValue = {
  theme: "system",
  resolvedTheme: "light",
  systemTheme: "light",
  setTheme: () => undefined,
}

export const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

export function useTheme() {
  return useContext(ThemeContext) ?? DEFAULT_THEME
}
