import { useLayoutEffect, useRef, useState, type RefObject } from "react"

// Copies the header of the table inside `rootRef` into a fixed layer below the
// organizer bar while the table scrolls under it. The copy is inert, hidden from
// assistive technology, and follows the table's horizontal scroll, with the day
// and total columns pinned to the edges.
export function useMealStickyHeader(rootRef: RefObject<HTMLElement | null>, layoutKey: string) {
  const stickyHeaderRef = useRef<HTMLDivElement>(null)
  const [isStickyHeaderVisible, setIsStickyHeaderVisible] = useState(false)

  useLayoutEffect(() => {
    const root = rootRef.current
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
  }, [rootRef, layoutKey])

  return { stickyHeaderRef, isStickyHeaderVisible }
}
