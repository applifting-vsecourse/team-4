import { useCallback, useRef } from "react"

/**
 * The key of a create request, one per content: a retry of the same values, as
 * after a lost answer, reuses it, so the server saves one record. `reset` ends
 * the attempt.
 */
export function useSubmissionKey() {
  const attempt = useRef<{ content: string; key: string } | null>(null)
  const keyFor = useCallback((values: object) => {
    const content = JSON.stringify(values)
    if (attempt.current?.content !== content) {
      attempt.current = { content, key: crypto.randomUUID() }
    }
    return attempt.current.key
  }, [])
  const reset = useCallback(() => {
    attempt.current = null
  }, [])
  return { keyFor, reset }
}
