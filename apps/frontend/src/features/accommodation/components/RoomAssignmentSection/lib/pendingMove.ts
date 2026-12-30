import type { BoardPerson, PlacementBoard } from "@/features/accommodation/lib/placements"

/** A move of one participant whose save has not answered yet. */
export type PendingMove = {
  termId: string
  personId: string
  /** The target room; null for "Bez pokoje". */
  roomId: string | null
}

const inOrder = (people: BoardPerson[]) =>
  [...people].sort((a, b) => a.name.localeCompare(b.name, "cs") || (a.id < b.id ? -1 : 1))

/**
 * The board with the moving participant shown only at the move's target and
 * marked pending, so nobody appears twice. The rooms' warnings stay the saved
 * ones: the server decides them once the move is saved.
 */
export function withPendingMove(board: PlacementBoard, move: PendingMove | null): PlacementBoard {
  const person = move && board.people.find((candidate) => candidate.id === move.personId)
  if (!move || !person) return board
  const target = board.rooms.some((room) => room.id === move.roomId) ? move.roomId : null
  const moved: BoardPerson = { ...person, roomId: target, isPending: true }
  const others = board.people.filter((candidate) => candidate.id !== person.id)
  const rooms = board.rooms.map((room) => {
    const people = inOrder([
      ...room.people.filter((candidate) => candidate.id !== person.id),
      ...(room.id === target ? [moved] : []),
    ])
    return {
      ...room,
      people,
      free: Math.max(0, room.baseBeds + room.extraBeds - people.length),
    }
  })
  return {
    ...board,
    people: inOrder([...others, moved]),
    rooms,
    unplaced: inOrder([
      ...board.unplaced.filter((candidate) => candidate.id !== person.id),
      ...(target === null ? [moved] : []),
    ]),
  }
}
