import { useEffect, useRef, useState, type ReactNode } from "react"
import { IconChevronRight } from "@tabler/icons-react"

import { cn } from "@/lib/utils"

/**
 * A horizontally scrollable row with a right-edge cue while more items remain. It reaches past
 * the right edge of its container on mobile (`-mr-4`, the page's inset); `className` sets a
 * different reach for a container with a smaller inset.
 */
export function HorizontalOverflowViewport({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [shouldShowRightCue, setShouldShowRightCue] = useState(false)

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const updateCue = () => {
      const hasMoreContent = viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 1
      setShouldShowRightCue(viewport.scrollWidth > viewport.clientWidth + 1 && hasMoreContent)
    }

    updateCue()
    viewport.addEventListener("scroll", updateCue, { passive: true })
    const observer = new ResizeObserver(updateCue)
    observer.observe(viewport)
    if (viewport.firstElementChild instanceof HTMLElement) {
      observer.observe(viewport.firstElementChild)
    }

    return () => {
      viewport.removeEventListener("scroll", updateCue)
      observer.disconnect()
    }
  }, [])

  return (
    <div className={cn("relative -mr-4 min-w-0 md:mr-0", className)}>
      <div
        ref={viewportRef}
        // The padding keeps the items' 3px focus ring inside the scroll box, the margin keeps
        // them aligned with the content around.
        className="-m-1 w-auto overflow-x-auto p-1"
      >
        {children}
      </div>
      {/* -right-1: the scroll box above reaches 4px past this one (its -m-1). */}
      {shouldShowRightCue ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -right-1 z-10 flex w-9 items-center justify-end bg-gradient-to-l from-background via-background/90 to-transparent pr-1 text-muted-foreground md:hidden"
        >
          <IconChevronRight className="size-4" />
        </div>
      ) : null}
    </div>
  )
}
