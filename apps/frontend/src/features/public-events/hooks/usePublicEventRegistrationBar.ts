import { useEffect, useState, type RefObject } from "react"

/** Reveals the bottom action only while the original registration link is out of view. */
export function usePublicEventRegistrationBar({
  isAvailable,
  originalActionRef,
  floatingActionRef,
}: {
  isAvailable: boolean
  originalActionRef: RefObject<HTMLAnchorElement | null>
  floatingActionRef: RefObject<HTMLDivElement | null>
}) {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const originalAction = originalActionRef.current
    if (!isAvailable || !originalAction || typeof IntersectionObserver === "undefined") return

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return
      const shouldShow = !entry.isIntersecting

      if (!shouldShow && floatingActionRef.current?.contains(document.activeElement)) {
        originalAction.focus({ preventScroll: true })
      }

      setIsVisible(shouldShow)
    })

    observer.observe(originalAction)
    return () => observer.disconnect()
  }, [floatingActionRef, isAvailable, originalActionRef])

  return isVisible
}
