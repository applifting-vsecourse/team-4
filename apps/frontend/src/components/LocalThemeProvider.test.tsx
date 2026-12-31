import { act, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { LocalThemeProvider } from "@/components/LocalThemeProvider"
import { useTheme } from "@/hooks/useTheme"
import { SYSTEM_THEME_QUERY } from "@/lib/theme"

const media = { isDark: true, isPrinting: false }
const listeners = new Set<(event: MediaQueryListEvent) => void>()

function changeSystemTheme(isDark: boolean) {
  media.isDark = isDark
  act(() => listeners.forEach((listener) => listener({ matches: isDark } as MediaQueryListEvent)))
}

const ShownTheme = () => <p>{useTheme().resolvedTheme}</p>

describe("LocalThemeProvider", () => {
  beforeEach(() => {
    media.isDark = true
    media.isPrinting = false
    window.localStorage.clear()
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === SYSTEM_THEME_QUERY ? media.isDark : media.isPrinting,
      addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
        listeners.add(listener),
      removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
        listeners.delete(listener),
    }))
    render(
      <LocalThemeProvider>
        <ShownTheme />
      </LocalThemeProvider>,
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.removeAttribute("class")
    document.documentElement.removeAttribute("style")
  })

  it("follows a change of the system theme", () => {
    changeSystemTheme(false)

    expect(document.documentElement).toHaveClass("light")
    expect(screen.getByText("light")).toBeInTheDocument()
  })

  it("keeps the theme while printing, when the browser reports a light system", () => {
    media.isPrinting = true
    changeSystemTheme(false)

    expect(document.documentElement).toHaveClass("dark")
    expect(screen.getByText("dark")).toBeInTheDocument()

    media.isPrinting = false
    changeSystemTheme(true)

    expect(document.documentElement).toHaveClass("dark")
    expect(screen.getByText("dark")).toBeInTheDocument()
  })
})
