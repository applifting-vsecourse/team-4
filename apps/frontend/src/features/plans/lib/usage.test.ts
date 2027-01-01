import { describe, expect, it } from "vitest"

import { ofLimit, usedShare } from "@/features/plans/lib/usage"

describe("ofLimit", () => {
  it.each([
    [0, 3, "0 ze 3"],
    [3, 3, "3 ze 3"],
    [0, 25, "0 z 25"],
    [26, 25, "26 z 25"],
    [1, 2, "1 ze 2"],
    [1, 5, "1 z 5"],
    [1, 30, "1 ze 30"],
    [1, 20, "1 z 20"],
  ])("%i of %i reads %s", (used, limit, text) => {
    expect(ofLimit(used, limit)).toBe(text)
  })
})

describe("usedShare", () => {
  it("is the share of the limit, never past full", () => {
    expect(usedShare(0, 25)).toBe(0)
    expect(usedShare(1, 4)).toBe(25)
    expect(usedShare(30, 25)).toBe(100)
  })
})
