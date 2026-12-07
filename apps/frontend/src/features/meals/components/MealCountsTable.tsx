import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { IconChevronRight } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { formatCalendarDate, formatCalendarRange, formatCalendarWeekday } from "@/lib/date"

import "@/features/meals/components/meal-counts-table.css"

import type { MealCategory, MealOverview } from "@/features/meals/api/mealSchemas"
import {
  categoryAbbreviation,
  categoryCount,
  categoryKey,
  categoryLabel,
  mealColumns,
} from "@/features/meals/lib/mealCategories"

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
  const stickyHeaderRef = useRef<HTMLDivElement>(null)
  const [hasHiddenColumns, setHasHiddenColumns] = useState(false)
  const [isStickyHeaderVisible, setIsStickyHeaderVisible] = useState(false)

  useEffect(() => {
    const viewport = viewportRef.current?.querySelector<HTMLElement>(
      '[data-slot="table-container"]',
    )
    if (!viewport) return

    const updateCue = () => {
      setHasHiddenColumns(viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 1)
    }
    updateCue()
    viewport.addEventListener("scroll", updateCue, { passive: true })
    const observer = new ResizeObserver(updateCue)
    observer.observe(viewport)
    const table = viewport.querySelector("table")
    if (table) observer.observe(table)
    return () => {
      viewport.removeEventListener("scroll", updateCue)
      observer.disconnect()
    }
  }, [columns.length, overview.days.length])

  useLayoutEffect(() => {
    const root = viewportRef.current
    const table = root?.querySelector<HTMLTableElement>('[data-slot="table"]')
    const container = table?.parentElement
    const header = table?.tHead
    const stickyHeader = stickyHeaderRef.current
    if (!table || !container || !header || !stickyHeader) return

    const organizerBar = document.querySelector<HTMLElement>('[data-slot="organizer-bar"]')
    const content = document.createElement("div")
    content.className = "meal-counts-sticky-header-content"
    const stickyTable = table.cloneNode(false) as HTMLTableElement
    const stickyHead = header.cloneNode(true) as HTMLTableSectionElement
    stickyTable.replaceChildren(stickyHead)
    stickyTable.setAttribute("aria-hidden", "true")
    stickyTable.inert = true
    stickyTable.querySelectorAll<HTMLElement>("[tabindex]").forEach((element) => {
      element.tabIndex = -1
    })
    content.append(stickyTable)
    stickyHeader.replaceChildren(content)

    let frame: number | undefined
    let isVisibleState = false
    const measure = () => {
      const barBottom = organizerBar?.getBoundingClientRect().bottom ?? 0
      const containerRect = container.getBoundingClientRect()
      const headerRect = header.getBoundingClientRect()
      const isVisible =
        containerRect.top < barBottom && containerRect.bottom > barBottom + headerRect.height

      if (isVisible !== isVisibleState) {
        isVisibleState = isVisible
        setIsStickyHeaderVisible(isVisible)
      }

      stickyHeader.style.setProperty("--meal-sticky-top", `${barBottom}px`)
      stickyHeader.style.setProperty(
        "--meal-sticky-left",
        `${containerRect.left + container.clientLeft}px`,
      )
      stickyHeader.style.setProperty("--meal-sticky-width", `${container.clientWidth}px`)
      stickyHeader.style.setProperty("--meal-sticky-height", `${headerRect.height}px`)
      stickyHeader.style.setProperty("--meal-sticky-table-width", `${table.scrollWidth}px`)
      stickyHeader.style.setProperty("--meal-sticky-scroll-left", `${container.scrollLeft}px`)
      stickyTable.style.width = `${table.scrollWidth}px`

      const sourceRows = Array.from(header.rows)
      const sourceRowIndex = sourceRows.findIndex((row) => row.getClientRects().length > 0)
      const sourceRow = sourceRows[sourceRowIndex]
      const stickyRow = stickyHead.rows[sourceRowIndex]
      if (!sourceRow || !stickyRow) return
      Array.from(sourceRow.cells).forEach((cell, index) => {
        const stickyCell = stickyRow.cells.item(index)
        if (stickyCell) stickyCell.style.width = `${cell.getBoundingClientRect().width}px`
      })
      const maxScroll = Math.max(0, table.scrollWidth - container.clientWidth)
      const leadingCell = stickyHead.querySelector<HTMLElement>('[data-meal-edge="leading"]')
      const trailingCell = stickyHead.querySelector<HTMLElement>('[data-meal-edge="trailing"]')
      if (leadingCell) leadingCell.style.transform = `translateX(${container.scrollLeft}px)`
      if (trailingCell) {
        trailingCell.style.transform = `translateX(${container.scrollLeft - maxScroll}px)`
      }
    }

    const update = () => {
      if (typeof window.requestAnimationFrame !== "function") {
        measure()
        return
      }
      if (frame !== undefined) return
      frame = window.requestAnimationFrame(() => {
        frame = undefined
        measure()
      })
    }

    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    container.addEventListener("scroll", update, { passive: true })
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update)
    resizeObserver?.observe(container)
    resizeObserver?.observe(table)
    if (organizerBar) resizeObserver?.observe(organizerBar)

    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      container.removeEventListener("scroll", update)
      resizeObserver?.disconnect()
      if (frame !== undefined) window.cancelAnimationFrame(frame)
      stickyHeader.replaceChildren()
    }
  }, [columnKey, overview.days.length])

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
              {columns.map((column) => {
                const label = categoryLabel(column)
                const abbreviation = categoryAbbreviation(column)
                return (
                  <TableHead
                    key={categoryKey(column)}
                    scope="col"
                    className="min-w-24 text-right whitespace-normal"
                  >
                    {shouldAbbreviate ? (
                      <>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="inline"
                              className="print:hidden"
                              aria-label={`${abbreviation}: ${label}`}
                            >
                              <abbr className="no-underline">{abbreviation}</abbr>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>{label}</TooltipContent>
                        </Tooltip>
                        <span className="hidden print:inline">{abbreviation}</span>
                      </>
                    ) : (
                      label
                    )}
                  </TableHead>
                )
              })}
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
