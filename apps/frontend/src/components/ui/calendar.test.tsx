import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { Calendar } from "@/components/ui/calendar"

describe("Calendar", () => {
  // A re-render between finding a day and clicking it must not lose the click.
  it("keeps its day buttons when it renders again", () => {
    const onSelect = vi.fn()
    const view = () => (
      <Calendar
        mode="single"
        defaultMonth={new Date(2027, 6, 1)}
        onSelect={onSelect}
      />
    )
    const { rerender } = render(view())
    const day = screen.getByRole("button", { name: /15/ })

    rerender(view())
    day.click()

    expect(day).toBeInTheDocument()
    expect(onSelect).toHaveBeenCalledOnce()
  })
})
