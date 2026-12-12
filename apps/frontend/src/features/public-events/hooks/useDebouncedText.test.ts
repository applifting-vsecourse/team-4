import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useDebouncedText } from "@/features/public-events/hooks/useDebouncedText"

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe("useDebouncedText", () => {
  it("commits the text once typing pauses", () => {
    const onCommit = vi.fn()
    const { result } = renderHook(() => useDebouncedText(undefined, onCommit))

    act(() => result.current.setText("ab"))
    act(() => void vi.advanceTimersByTime(299))
    expect(onCommit).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(1))
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("ab")
  })

  it("does not commit text typed before the owner reset its filters", () => {
    const onCommit = vi.fn()
    const { result, rerender } = renderHook(
      ({ resetToken }) => useDebouncedText(undefined, onCommit, { resetToken }),
      { initialProps: { resetToken: 0 } },
    )

    act(() => result.current.setText("ab"))
    rerender({ resetToken: 1 })
    act(() => void vi.advanceTimersByTime(1000))

    expect(result.current.text).toBe("")
    expect(onCommit).not.toHaveBeenCalled()
  })

  it("commits a clear at once and only once", () => {
    const onCommit = vi.fn()
    const initial: { committed: string | undefined } = { committed: "ab" }
    const { result, rerender } = renderHook(
      ({ committed }) => useDebouncedText(committed, onCommit),
      { initialProps: initial },
    )

    act(() => result.current.clear())
    rerender({ committed: undefined })
    act(() => void vi.advanceTimersByTime(1000))

    expect(result.current.text).toBe("")
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(undefined)
  })
})
