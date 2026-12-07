import { useEffect, useRef, useState, type ReactNode } from "react"
import { IconChevronRight } from "@tabler/icons-react"

import { cn } from "@/lib/utils"

import "./HorizontalOverflowViewport.css"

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
      const shouldShowCue = viewport.scrollWidth > viewport.clientWidth + 1 && hasMoreContent
      setShouldShowRightCue(shouldShowCue)
    }

    updateCue()
    keepActiveControlVisible(viewport)
    viewport.addEventListener("scroll", updateCue, { passive: true })
    const activeControlObserver = new MutationObserver(() =>
      keepActiveControlVisible(
        viewport,
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      ),
    )
    activeControlObserver.observe(viewport, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-current", "aria-selected", "data-state"],
    })
    const handleFocus = () => keepActiveControlVisible(viewport)
    viewport.addEventListener("focusin", handleFocus)
    const handleResize = () => {
      updateCue()
      keepActiveControlVisible(viewport)
    }
    const observer = new ResizeObserver(handleResize)
    observer.observe(viewport)
    if (viewport.firstElementChild instanceof HTMLElement) {
      observer.observe(viewport.firstElementChild)
    }

    return () => {
      viewport.removeEventListener("scroll", updateCue)
      viewport.removeEventListener("focusin", handleFocus)
      activeControlObserver.disconnect()
      observer.disconnect()
    }
  }, [])

  return (
    <div className={cn("relative -mr-4 flex min-w-0 md:mr-0", className)}>
      <div
        ref={viewportRef}
        data-slot="horizontal-overflow-scrollport"
        // The padding keeps the items' 3px focus ring inside the scroll box, the margin keeps
        // them aligned on the left and vertically with the content around. The right edge stays
        // inside the outer viewport, which already reaches the container's intended edge.
        className="-my-1 -ml-1 min-w-0 flex-1 overflow-x-auto p-1"
      >
        {children}
      </div>
      {shouldShowRightCue ? (
        <div
          data-horizontal-overflow-cue
          aria-hidden="true"
          className="pointer-events-none flex w-9 shrink-0 items-center justify-end bg-gradient-to-l from-background via-background/90 to-transparent pr-1 text-muted-foreground md:hidden"
        >
          <IconChevronRight className="size-4" />
        </div>
      ) : null}
    </div>
  )
}

function keepActiveControlVisible(viewport: HTMLDivElement, behavior: ScrollBehavior = "auto") {
  const focusedControl =
    document.activeElement instanceof HTMLElement && viewport.contains(document.activeElement)
      ? document.activeElement
      : null
  const activeControl =
    focusedControl ??
    viewport.querySelector<HTMLElement>(
      '[aria-current], [aria-selected="true"], [data-state="active"]',
    )
  if (!activeControl) return

  const viewportBounds = viewport.getBoundingClientRect()
  const controlBounds = activeControl.getBoundingClientRect()
  const style = getComputedStyle(viewport)
  const availableLeft = viewportBounds.left + Number.parseFloat(style.paddingLeft)
  const availableRight = viewportBounds.right - Number.parseFloat(style.paddingRight)

  let scrollLeft = viewport.scrollLeft
  if (controlBounds.left < availableLeft) scrollLeft -= availableLeft - controlBounds.left
  else if (controlBounds.right > availableRight) scrollLeft += controlBounds.right - availableRight
  else return

  viewport.scrollTo({ left: scrollLeft, behavior })
}
