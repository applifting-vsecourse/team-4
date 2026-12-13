import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"

import { placementKeys } from "@/features/accommodation/api/placementQueryOptions"

describe("placementKeys", () => {
  it("keeps the participant's placements apart from the organizer's", async () => {
    const client = new QueryClient()
    const organizer = placementKeys.term("org", "event", "term")
    const participant = placementKeys.participant("registration", ["t1"])
    client.setQueryData(organizer, "organizer")
    client.setQueryData(participant, "participant")

    await client.invalidateQueries({ queryKey: placementKeys.all() })

    expect(client.getQueryState(organizer)?.isInvalidated).toBe(true)
    expect(client.getQueryState(participant)?.isInvalidated).toBe(false)
  })

  it("tells a registration's confirmed terms apart", () => {
    expect(placementKeys.participant("registration", ["t1"])).not.toEqual(
      placementKeys.participant("registration", ["t1", "t2"]),
    )
    expect(placementKeys.participant("registration", [])).not.toEqual(
      placementKeys.participant("other", []),
    )
  })
})
