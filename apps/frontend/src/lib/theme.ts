import { type ResolvedTheme, type Theme } from "@/hooks/useTheme"

export const THEME_STORAGE_KEY = "theme"
export const SYSTEM_THEME_QUERY = "(prefers-color-scheme: dark)"

export function readStoredTheme(): Theme {
  try {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
      return savedTheme
    }
  } catch {
    return "system"
  }
  return "system"
}

export function readSystemTheme(): ResolvedTheme {
  return window.matchMedia?.(SYSTEM_THEME_QUERY).matches === true ? "dark" : "light"
}

export function applyTheme(theme: Theme, systemTheme: ResolvedTheme) {
  const resolvedTheme = theme === "system" ? systemTheme : theme
  const root = document.documentElement
  root.classList.remove("light", "dark")
  root.classList.add(resolvedTheme)
  root.style.colorScheme = resolvedTheme
}
