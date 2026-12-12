import { useRef } from "react"
import { IconChevronRight } from "@tabler/icons-react"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TooltipProvider } from "@/components/ui/tooltip"
import { formatCalendarDate, formatCalendarRange, formatCalendarWeekday } from "@/lib/date"

import "@/features/meals/components/meal-counts-table.css"

import type { MealCategory, MealOverview } from "@/features/meals/api/mealSchemas"
import { MealColumnHead } from "@/features/meals/components/MealColumnHead"
import { useHiddenColumnsCue } from "@/features/meals/hooks/useHiddenColumnsCue"
import { useMealStickyHeader } from "@/features/meals/hooks/useMealStickyHeader"
import { categoryCount, categoryKey, mealColumns } from "@/features/meals/lib/mealCategories"

type MealCountsTableProps = {
  overview: MealOverview
  /** Names the scrollable region on screen; the printout has no scroll. */
  containerLabel?: string
  /** A subset is used to print wide tables as readable column groups. */
  columns?: MealCategory[]
}

// Den × stravovací kategorie: backend counts and daily totals remain authoritative.
export function MealCountsTable({
  overview,
  containerLabel,
  columns: groupedColumns,
}: MealCountsTableProps) {
  const columns = groupedColumns ?? mealColumns(overview)
  const shouldAbbreviate = columns.length > 1
  const isCompact = columns.length <= 5
  const columnKey = columns.map(categoryKey).join("|")
  const viewportRef = useRef<HTMLDivElement>(null)
  const hasHiddenColumns = useHiddenColumnsCue(
    viewportRef,
    `${columns.length}:${overview.days.length}`,
  )
  const { stickyHeaderRef, isStickyHeaderVisible } = useMealStickyHeader(
    viewportRef,
    `${columnKey}:${overview.days.length}`,
  )

  return (
    <div
      ref={viewportRef}
      data-meal-counts-table
      data-meal-density={isCompact ? "compact" : "wide"}
      className="relative"
    >
      <Table
        containerLabel={containerLabel}
        className={`${isCompact ? "w-max min-w-0" : "w-full min-w-max"} table-auto print:w-full`}
        containerOnKeyDown={(event) => {
          const viewport = event.currentTarget
          if (
            event.target !== viewport ||
            (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
          ) {
            return
          }
          event.preventDefault()
          if (viewport) viewport.scrollLeft += event.key === "ArrowRight" ? 96 : -96
        }}
      >
        <TooltipProvider delayDuration={150}>
          <TableHeader>
            <TableRow className="hidden print:table-row">
              <TableHead
                scope="colgroup"
                colSpan={columns.length + 2}
              >
                {overview.termLabel} · {formatCalendarRange(overview.startDate, overview.endDate)}
              </TableHead>
            </TableRow>
            <TableRow>
              <TableHead
                scope="col"
                data-meal-edge="leading"
                className="left-0 min-w-36 whitespace-nowrap"
              >
                Den
              </TableHead>
              {columns.map((column) => (
                <MealColumnHead
                  key={categoryKey(column)}
                  column={column}
                  shouldAbbreviate={shouldAbbreviate}
                />
              ))}
              <TableHead
                scope="col"
                data-meal-edge="trailing"
                className="right-0 min-w-32 text-right whitespace-nowrap"
              >
                Celkem osob
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overview.days.map((day) => (
              <TableRow key={day.date}>
                <TableCell
                  data-meal-edge="leading"
                  className="left-0 min-w-36 whitespace-nowrap"
                >
                  <span className="font-medium">
                    {formatCalendarWeekday(day.date)} {formatCalendarDate(day.date)}
                  </span>
                </TableCell>
                {columns.map((column) => (
                  <TableCell
                    key={categoryKey(column)}
                    className="min-w-24 text-right"
                  >
                    <span className="font-mono tabular-nums">{categoryCount(day, column)}</span>
                  </TableCell>
                ))}
                <TableCell
                  data-meal-edge="trailing"
                  className="right-0 min-w-32 text-right"
                >
                  <span className="font-mono font-semibold tabular-nums">{day.total}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TooltipProvider>
      </Table>
      <div
        ref={stickyHeaderRef}
        data-visible={isStickyHeaderVisible}
        aria-hidden="true"
        className="meal-counts-sticky-header print:hidden"
      />
      {hasHiddenColumns ? (
        <div
          aria-hidden="true"
          data-meal-overflow-cue
          className="pointer-events-none absolute inset-y-0 right-0 z-10 flex w-9 items-center justify-end bg-gradient-to-l from-card via-card/90 to-transparent pr-1 text-muted-foreground print:hidden"
        >
          <IconChevronRight className="size-4" />
        </div>
      ) : null}
      {hasHiddenColumns ? (
        <span className="sr-only">Další sloupce jsou dostupné vodorovným posunem.</span>
      ) : null}
    </div>
  )
}
