import { useContext, type ReactNode } from "react"

import { LocalThemeProvider } from "@/components/LocalThemeProvider"
import { ThemeContext, type ResolvedTheme } from "@/hooks/useTheme"

/** Applies the saved theme without rendering next-themes' inline script in the React tree. */
export function ThemeProvider({
  children,
  forcedTheme,
}: {
  children: ReactNode
  forcedTheme?: ResolvedTheme
}) {
  const parentTheme = useContext(ThemeContext)
  if (parentTheme) return children

  return <LocalThemeProvider forcedTheme={forcedTheme}>{children}</LocalThemeProvider>
}
