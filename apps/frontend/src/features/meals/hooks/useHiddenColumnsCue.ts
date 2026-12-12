import { useEffect, useState, type RefObject } from "react"

/** Whether the table inside `rootRef` has columns scrolled out of view on the right. */
export function useHiddenColumnsCue(rootRef: RefObject<HTMLElement | null>, layoutKey: string) {
  const [hasHiddenColumns, setHasHiddenColumns] = useState(false)

  useEffect(() => {
    const viewport = rootRef.current?.querySelector<HTMLElement>('[data-slot="table-container"]')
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
  }, [rootRef, layoutKey])

  return hasHiddenColumns
}
