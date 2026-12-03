import { describe, expect, it } from "vitest"

import {
  HEALTH_CLEARED_SUMMARY,
  makeOwnChange,
  PHONE_SUMMARY,
} from "@/features/registrations/fixtures/registrationChanges"
import { describeHistoryEntry, toSummaryProps } from "@/features/registrations/lib/changeSummary"

describe("the health note in the history (#561)", () => {
  it("names a change of the note alone, without empty terms", () => {
    const cleared = makeOwnChange({
      status: "applied",
      kinds: ["data"],
      summary: HEALTH_CLEARED_SUMMARY,
    })
    expect(describeHistoryEntry(cleared)).toBe("Smazání zdravotních omezení – provedeno")
    expect(
      describeHistoryEntry({ ...cleared, summary: { ...HEALTH_CLEARED_SUMMARY, health: "added" } }),
    ).toBe("Úprava zdravotních omezení – provedeno")
  })

  it("shows how the note changed, never its text", () => {
    expect(toSummaryProps({ ...PHONE_SUMMARY, health: "cleared" }).values).toContainEqual({
      label: "Zdravotní omezení",
      original: "Uvedeno",
      proposed: "Smazáno",
    })
    expect(
      (toSummaryProps(PHONE_SUMMARY).values ?? []).some((row) => row.label === "Zdravotní omezení"),
    ).toBe(false)
  })
})
