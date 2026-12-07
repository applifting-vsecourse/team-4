import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"

describe("HorizontalOverflowViewport", () => {
  it("does not pull the selected control back while the user scrolls horizontally", () => {
    render(
      <HorizontalOverflowViewport>
        <button
          type="button"
          role="tab"
          aria-selected="true"
        >
          Pobyt
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="false"
        >
          Platby
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="false"
        >
          Program
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="false"
        >
          Údaje přihlášky
        </button>
      </HorizontalOverflowViewport>,
    )

    const viewport = screen
      .getByText("Pobyt")
      .closest("[data-slot='horizontal-overflow-scrollport']")
    const selectedControl = screen.getByRole("tab", { name: "Pobyt" })
    expect(viewport).not.toBeNull()
    if (!(viewport instanceof HTMLDivElement)) throw new Error("Missing horizontal scrollport")

    Object.defineProperties(viewport, {
      clientWidth: { configurable: true, value: 100 },
      scrollWidth: { configurable: true, value: 260 },
    })
    viewport.getBoundingClientRect = () =>
      ({ left: 0, right: 100, top: 0, bottom: 40, width: 100, height: 40 }) as DOMRect
    selectedControl.getBoundingClientRect = () => {
      const left = 4 - viewport.scrollLeft
      return { left, right: left + 44, top: 0, bottom: 40, width: 44, height: 40 } as DOMRect
    }

    viewport.scrollLeft = 60
    fireEvent.scroll(viewport)

    expect(viewport.scrollLeft).toBe(60)
    expect(
      viewport.parentElement?.querySelector("[data-horizontal-overflow-cue]"),
    ).toBeInTheDocument()
  })
})
