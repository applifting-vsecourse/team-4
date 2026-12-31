import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react"

import { ThemeContext, type ResolvedTheme, type Theme } from "@/hooks/useTheme"
import {
  applyTheme,
  readStoredTheme,
  readSystemTheme,
  SYSTEM_THEME_QUERY,
  THEME_STORAGE_KEY,
} from "@/lib/theme"

/** The theme state of the outermost `ThemeProvider`. */
export function LocalThemeProvider({
  children,
  forcedTheme,
}: {
  children: ReactNode
  forcedTheme?: ResolvedTheme
}) {
  const [theme, setThemeState] = useState<Theme>(readStoredTheme)
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(readSystemTheme)
  const activeTheme = forcedTheme ?? theme
  const resolvedTheme = activeTheme === "system" ? systemTheme : activeTheme

  useEffect(() => {
    applyTheme(activeTheme, systemTheme)

    const media = window.matchMedia?.(SYSTEM_THEME_QUERY)
    if (!media) return

    const onSystemThemeChange = (event: MediaQueryListEvent) => {
      // Chromium reports a light system theme while it prints; the page behind
      // the print dialog keeps its theme and the print styles make paper light.
      if (window.matchMedia("print").matches) return
      const nextSystemTheme = event.matches ? "dark" : "light"
      setSystemTheme(nextSystemTheme)
      if (activeTheme === "system") applyTheme(nextSystemTheme, nextSystemTheme)
    }

    media.addEventListener("change", onSystemThemeChange)
    return () => media.removeEventListener("change", onSystemThemeChange)
  }, [activeTheme, systemTheme])

  const setTheme: Dispatch<SetStateAction<Theme>> = (nextTheme) => {
    const selectedTheme = typeof nextTheme === "function" ? nextTheme(theme) : nextTheme
    setThemeState(selectedTheme)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, selectedTheme)
    } catch {
      // The selected theme still applies for this session when storage is disabled.
    }
  }

  return (
    <ThemeContext.Provider value={{ theme: activeTheme, resolvedTheme, systemTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
