import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react"

export type Theme = "light" | "dark" | "system"
type ResolvedTheme = Exclude<Theme, "system">

type ThemeContextValue = {
  theme: Theme
  resolvedTheme: ResolvedTheme
  systemTheme: ResolvedTheme
  setTheme: Dispatch<SetStateAction<Theme>>
}

const THEME_STORAGE_KEY = "theme"
const SYSTEM_THEME_QUERY = "(prefers-color-scheme: dark)"

const DEFAULT_THEME: ThemeContextValue = {
  theme: "system",
  resolvedTheme: "light",
  systemTheme: "light",
  setTheme: () => undefined,
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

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

function LocalThemeProvider({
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

function readStoredTheme(): Theme {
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

function readSystemTheme(): ResolvedTheme {
  return window.matchMedia?.(SYSTEM_THEME_QUERY).matches === true ? "dark" : "light"
}

function applyTheme(theme: Theme, systemTheme: ResolvedTheme) {
  const resolvedTheme = theme === "system" ? systemTheme : theme
  const root = document.documentElement
  root.classList.remove("light", "dark")
  root.classList.add(resolvedTheme)
  root.style.colorScheme = resolvedTheme
}

export function useTheme() {
  return useContext(ThemeContext) ?? DEFAULT_THEME
}
