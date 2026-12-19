import { describe, expect, it } from "vitest"

import { checkEntry, checkReason, REASON_MAX_LENGTH } from "@/features/accommodation/lib/reason"

const TOO_LONG = "Důvod může mít nejvýše 500 znaků."

describe("checkReason", () => {
  it("asks for an empty reason", () => {
    expect(checkReason("")).toBe("Uveďte důvod.")
  })

  it("asks for a reason of whitespace only", () => {
    expect(checkReason("  \n\t ")).toBe("Uveďte důvod.")
  })

  it("asks with the caller's message", () => {
    expect(checkReason(" ", "Uveďte důvod změny pořadí.")).toBe("Uveďte důvod změny pořadí.")
  })

  it("accepts exactly the limit after trimming", () => {
    expect(REASON_MAX_LENGTH).toBe(500)
    expect(checkReason(`  ${"a".repeat(500)}  `)).toBeUndefined()
  })

  it("refuses one character over the limit after trimming", () => {
    expect(checkReason(`  ${"a".repeat(501)}  `)).toBe(TOO_LONG)
  })
})

describe("checkEntry", () => {
  it("asks for a value and a reason", () => {
    expect(checkEntry("", " ")).toEqual({
      valueError: "Vyberte hodnotu.",
      reasonError: "Uveďte důvod.",
    })
  })

  it("refuses a reason over the limit", () => {
    expect(checkEntry("female", "a".repeat(501))).toEqual({
      valueError: undefined,
      reasonError: TOO_LONG,
    })
  })

  it("accepts a value with a reason", () => {
    expect(checkEntry("female", " Rodič upřesnil. ")).toEqual({
      valueError: undefined,
      reasonError: undefined,
    })
  })
})
