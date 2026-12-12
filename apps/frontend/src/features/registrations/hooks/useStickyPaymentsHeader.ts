import { useLayoutEffect, useRef, useState } from "react"

// Copies the payments table's header into a fixed layer (`payments-sticky-header`)
// below the organizer bar while the header itself is scrolled away. The copy is
// inert and hidden from assistive technology. `layoutKey` changes whenever the
// table may have been replaced or resized by its own content (sorting, loading,
// the number of rows).
export function useStickyPaymentsHeader(layoutKey: string) {
  const tableRef = useRef<HTMLTableElement>(null)
  const stickyHeaderRef = useRef<HTMLDivElement>(null)
  const [isStickyHeaderVisible, setIsStickyHeaderVisible] = useState(false)

  useLayoutEffect(() => {
    const table = tableRef.current
    const container = table?.parentElement
    const stickyHeader = stickyHeaderRef.current
    const header = table?.tHead
    if (!table || !container || !stickyHeader || !header) {
      setIsStickyHeaderVisible(false)
      return
    }

    const organizerBar = document.querySelector<HTMLElement>('[data-slot="organizer-bar"]')
    const content = document.createElement("div")
    content.className = "payments-sticky-header-content"
    const stickyTable = table.cloneNode(false) as HTMLTableElement
    const stickyHead = header.cloneNode(true) as HTMLTableSectionElement
    stickyTable.replaceChildren(stickyHead)
    stickyTable.setAttribute("aria-hidden", "true")
    stickyTable.inert = true
    stickyTable.querySelectorAll("button").forEach((button) => {
      button.tabIndex = -1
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
        headerRect.top < barBottom &&
        headerRect.bottom > barBottom &&
        containerRect.bottom > barBottom + headerRect.height

      if (isVisible !== isVisibleState) {
        isVisibleState = isVisible
        setIsStickyHeaderVisible(isVisible)
      }

      stickyHeader.style.setProperty("--payments-sticky-top", `${barBottom}px`)
      stickyHeader.style.setProperty(
        "--payments-sticky-left",
        `${containerRect.left + container.clientLeft}px`,
      )
      stickyHeader.style.setProperty("--payments-sticky-width", `${container.clientWidth}px`)
      stickyHeader.style.setProperty("--payments-sticky-height", `${headerRect.height}px`)
      stickyHeader.style.setProperty("--payments-sticky-table-width", `${table.scrollWidth}px`)
      stickyHeader.style.setProperty("--payments-sticky-scroll-left", `${container.scrollLeft}px`)
      stickyTable.style.width = `${table.scrollWidth}px`
      Array.from(header.rows[0]?.cells ?? []).forEach((cell, index) => {
        const stickyCell = stickyHead.rows[0]?.cells.item(index)
        if (stickyCell) stickyCell.style.width = `${cell.getBoundingClientRect().width}px`
      })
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

    measure()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    container.addEventListener("scroll", update, { passive: true })
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update)
    resizeObserver?.observe(container)
    resizeObserver?.observe(table)
    resizeObserver?.observe(header)
    Array.from(header.rows[0]?.cells ?? []).forEach((cell) => resizeObserver?.observe(cell))
    if (organizerBar) resizeObserver?.observe(organizerBar)

    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      container.removeEventListener("scroll", update)
      resizeObserver?.disconnect()
      if (frame !== undefined && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(frame)
      }
      stickyHeader.replaceChildren()
    }
  }, [layoutKey])

  return { tableRef, stickyHeaderRef, isStickyHeaderVisible }
}
