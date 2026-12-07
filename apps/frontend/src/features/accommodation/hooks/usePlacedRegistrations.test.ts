import { describe, expect, it } from "vitest"

import {
  termPlacementsSchema,
  type TermPlacements,
} from "@/features/accommodation/api/placementSchemas"
import {
  placementResponse,
  PLACEMENTS_STORE,
  WITHOUT_PLACEMENTS_STORE,
} from "@/features/accommodation/fixtures/placements"
import { termRoomUse } from "@/features/accommodation/hooks/usePlacedRegistrations"

const term = (store: typeof PLACEMENTS_STORE): TermPlacements =>
  termPlacementsSchema.parse(placementResponse(store))

describe("termRoomUse", () => {
  it("counts beds with extra beds, confirmed, placed and unplaced of one term", () => {
    expect(termRoomUse("t1", term(PLACEMENTS_STORE))).toEqual({
      termId: "t1",
      beds: 15,
      confirmed: 10,
      placed: 8,
      unplaced: 2,
    })
  })

  it("counts a person placed in one term as unplaced in another", () => {
    const first = termRoomUse("t1", term(PLACEMENTS_STORE))
    const second = termRoomUse("t2", term(WITHOUT_PLACEMENTS_STORE))
    expect(first.unplaced).toBe(2)
    expect(second).toMatchObject({ confirmed: 10, placed: 0, unplaced: 10 })
  })

  it("leaves out the beds of a room unavailable in the term", () => {
    const srubClosed = {
      ...PLACEMENTS_STORE,
      rooms: PLACEMENTS_STORE.rooms.map((room) =>
        room.label === "Srub u lesa" ? { ...room, isAvailable: false } : room,
      ),
    }
    expect(termRoomUse("t1", term(srubClosed)).beds).toBe(13)
  })
})
