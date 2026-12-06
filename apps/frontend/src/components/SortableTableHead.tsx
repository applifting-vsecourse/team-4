import { IconArrowDown, IconArrowUp, IconSelector } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { TableHead } from "@/components/ui/table"
import { cn } from "@/lib/utils"

export type SortDirection = "asc" | "desc"

type SortableTableHeadProps = {
  label: string
  /** Null while the table is sorted by another column. */
  direction: SortDirection | null
  onSort: () => void
  /** Amounts are right-aligned, with their header. */
  isNumeric?: boolean
  className?: string
}

// A column header that sorts its table; the arrow and `aria-sort` mark the
// active column and its direction.
export function SortableTableHead({
  label,
  direction,
  onSort,
  isNumeric = false,
  className,
}: SortableTableHeadProps) {
  const Icon = direction === null ? IconSelector : direction === "asc" ? IconArrowUp : IconArrowDown
  return (
    <TableHead
      className={cn(isNumeric ? "text-right whitespace-nowrap" : "whitespace-nowrap", className)}
      aria-sort={direction === null ? "none" : direction === "asc" ? "ascending" : "descending"}
    >
      {/* The margin takes back the button's padding and its transparent border (2.5 + 0.25),
          so the label lines up with the text of the cells. */}
      <div className="-mx-2.75 flex">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={
            isNumeric ? "flex w-full flex-row-reverse justify-start" : "flex w-full justify-start"
          }
          onClick={onSort}
        >
          <span>{label}</span>
          <Icon aria-hidden="true" />
        </Button>
      </div>
    </TableHead>
  )
}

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
