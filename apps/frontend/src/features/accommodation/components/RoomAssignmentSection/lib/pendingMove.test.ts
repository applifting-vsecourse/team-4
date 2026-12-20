import { describe, expect, it } from "vitest"

import { withPendingMove } from "@/features/accommodation/components/RoomAssignmentSection/lib/pendingMove"
import type {
  BoardPerson,
  BoardRoom,
  PlacementBoard,
} from "@/features/accommodation/lib/placements"

const person = (id: string, name: string, roomId: string | null): BoardPerson => ({
  id,
  name,
  value: null,
  roomId,
  isLocked: false,
})

const room = (id: string, people: BoardPerson[]): BoardRoom => ({
  id,
  label: id,
  baseBeds: 2,
  extraBeds: 0,
  isAvailable: true,
  warnings: [],
  confirmedWarnings: [],
  people,
  free: 2 - people.length,
})

const jana = person("jana", "Jana", "a")
const petr = person("petr", "Petr", null)
const adam = person("adam", "Adam", "b")

const board: PlacementBoard = {
  hardAttribute: null,
  people: [adam, jana, petr],
  rooms: [room("a", [jana]), room("b", [adam])],
  unplaced: [petr],
}

const roomOf = (shown: PlacementBoard, id: string) => {
  const found = shown.rooms.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`No room ${id}`)
  return found
}

const names = (people: BoardPerson[]) => people.map((p) => (p.isPending ? `${p.name}*` : p.name))

describe("withPendingMove", () => {
  it("shows the person only at the target, marked pending", () => {
    const shown = withPendingMove(board, { termId: "t", personId: "petr", roomId: "b" })

    expect(names(roomOf(shown, "b").people)).toEqual(["Adam", "Petr*"])
    expect(roomOf(shown, "b").free).toBe(0)
    expect(shown.unplaced).toEqual([])
    expect(shown.people.filter((p) => p.id === "petr")).toHaveLength(1)
  })

  it("moves a removed person to the unplaced", () => {
    const shown = withPendingMove(board, { termId: "t", personId: "jana", roomId: null })

    expect(roomOf(shown, "a").people).toEqual([])
    expect(names(shown.unplaced)).toEqual(["Jana*", "Petr"])
  })

  it("keeps a single entry when the saved board already has the person there", () => {
    const saved: PlacementBoard = {
      ...board,
      rooms: [room("a", [jana]), room("b", [adam, { ...petr, roomId: "b" }])],
      unplaced: [],
    }
    const shown = withPendingMove(saved, { termId: "t", personId: "petr", roomId: "b" })

    expect(names(roomOf(shown, "b").people)).toEqual(["Adam", "Petr*"])
  })

  it("leaves the board as saved without a move or for someone not on it", () => {
    expect(withPendingMove(board, null)).toBe(board)
    expect(withPendingMove(board, { termId: "t", personId: "nobody", roomId: "a" })).toBe(board)
  })
})
