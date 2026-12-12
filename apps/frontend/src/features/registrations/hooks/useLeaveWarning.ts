import { useEffect } from "react"

// Reports unsaved changes to the page and asks the browser to confirm leaving
// while there are any.
export function useLeaveWarning(
  hasUnsavedChanges: boolean,
  onDirtyChange?: (isDirty: boolean) => void,
) {
  useEffect(() => {
    onDirtyChange?.(hasUnsavedChanges)
    if (!hasUnsavedChanges) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [hasUnsavedChanges, onDirtyChange])
}
