export type SortDirection = "asc" | "desc"

/** Clicking the active column flips the direction; a new one starts with `firstDirection`. */
export function nextSort<Key extends string>(
  current: { key: Key; direction: SortDirection },
  key: Key,
  firstDirection: SortDirection,
) {
  return current.key === key
    ? { key, direction: current.direction === "asc" ? ("desc" as const) : ("asc" as const) }
    : { key, direction: firstDirection }
}
