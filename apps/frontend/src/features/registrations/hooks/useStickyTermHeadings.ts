import { useLayoutEffect, useRef, useState } from "react"

import { type RegistrationGroup } from "@/features/registrations/lib/registrationList"

// The table's horizontal overflow wrapper is not the page's vertical scroller.
// Mirror its column and active-term headings in a fixed, aria-hidden layer so
// they stay with the document scroll without adding a second vertical scroller.
export function useStickyTermHeadings(groups: RegistrationGroup[]) {
  const tableRef = useRef<HTMLTableElement>(null)
  const stickyLayersRef = useRef<HTMLDivElement>(null)
  const [stickyTerms, setStickyTerms] = useState<{ current?: string; next?: string }>({})
  const [isStickyVisible, setIsStickyVisible] = useState(false)

  useLayoutEffect(() => {
    const table = tableRef.current
    const container = table?.parentElement
    const layers = stickyLayersRef.current
    const header = table?.tHead
    if (!table || !container || !layers || !header) return

    const organizerBar = document.querySelector<HTMLElement>('[data-slot="organizer-bar"]')
    let frame: number | undefined
    let isVisibleState = false
    let termState = ""

    const measure = () => {
      const barBottom = organizerBar?.getBoundingClientRect().bottom ?? 0
      const containerRect = container.getBoundingClientRect()
      const headerHeight = header.getBoundingClientRect().height
      const termRows = Array.from(
        table.querySelectorAll<HTMLTableRowElement>("[data-registration-term-row]"),
      )
      const termTop = barBottom + headerHeight
      let currentIndex = -1
      termRows.forEach((row, index) => {
        if (row.getBoundingClientRect().top <= termTop + 0.5) currentIndex = index
      })
      const nextIndex = currentIndex < 0 ? -1 : currentIndex + 1
      const currentTerm = groups[currentIndex]?.term
      const nextTerm = groups[nextIndex]?.term
      const nextTermTop = termRows[nextIndex]?.getBoundingClientRect().top
      const currentHeight = termRows[currentIndex]?.getBoundingClientRect().height ?? 0
      const isVisible =
        containerRect.top < barBottom &&
        containerRect.bottom > barBottom + headerHeight + currentHeight
      if (isVisible !== isVisibleState) {
        isVisibleState = isVisible
        setIsStickyVisible(isVisible)
      }
      const push =
        nextTermTop === undefined
          ? 0
          : Math.max(0, Math.min(currentHeight, currentHeight - (nextTermTop - termTop)))
      const termKey = `${currentTerm?.id ?? ""}:${nextTerm?.id ?? ""}`
      if (termKey !== termState) {
        termState = termKey
        setStickyTerms({ current: currentTerm?.id, next: nextTerm?.id })
      }

      const headerCells = Array.from(header.rows[0]?.cells ?? [])
      const columns = headerCells.map((cell) => `${cell.getBoundingClientRect().width}px`).join(" ")
      layers.style.setProperty(
        "--registrations-sticky-left",
        `${containerRect.left + container.clientLeft}px`,
      )
      layers.style.setProperty("--registrations-sticky-width", `${container.clientWidth}px`)
      layers.style.setProperty("--registrations-sticky-table-width", `${table.scrollWidth}px`)
      layers.style.setProperty("--registrations-sticky-scroll-left", `${container.scrollLeft}px`)
      layers.style.setProperty("--registrations-sticky-columns", columns)
      layers.style.setProperty("--registrations-sticky-header-height", `${headerHeight}px`)
      layers.style.setProperty("--registrations-sticky-term-height", `${currentHeight}px`)
      layers.style.setProperty("--registrations-sticky-current-top", `${headerHeight - push}px`)
      layers.style.setProperty(
        "--registrations-sticky-next-top",
        `${headerHeight + currentHeight - push}px`,
      )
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
    resizeObserver?.observe(header)
    if (organizerBar) resizeObserver?.observe(organizerBar)

    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      container.removeEventListener("scroll", update)
      resizeObserver?.disconnect()
      if (frame !== undefined && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(frame)
      }
    }
  }, [groups])

  const stickyCurrent = groups.find((group) => group.term.id === stickyTerms.current)
  const stickyNext = groups.find((group) => group.term.id === stickyTerms.next)

  return { tableRef, stickyLayersRef, isStickyVisible, stickyCurrent, stickyNext }
}
