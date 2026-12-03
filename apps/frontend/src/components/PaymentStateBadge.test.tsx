import { describe, expect, it } from "vitest"

import { paymentDisplayState } from "@/components/PaymentStateBadge"

describe("paymentDisplayState", () => {
  it.each([
    [450_000, 0, "unpaid"],
    [450_000, 200_000, "partial"],
    [450_000, 450_000, "paid"],
    [450_000, 500_000, "overpaid"],
    [0, 0, "none"],
    [0, 100, "overpaid"],
  ] as const)("due %i and paid %i maps to %s", (dueMinor, paidMinor, expected) => {
    expect(paymentDisplayState(dueMinor, paidMinor)).toBe(expected)
  })
})
