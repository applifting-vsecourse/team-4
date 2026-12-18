/**
 * Mirrors the server's limit of the reason an organizer gives for a
 * determination, a term decision or a move in a queue.
 */
export const REASON_MAX_LENGTH = 500

/** What is wrong with the reason, if anything; `emptyMessage` asks for a missing one. */
export function checkReason(reason: string, emptyMessage = "Uveďte důvod.") {
  const trimmed = reason.trim()
  if (!trimmed) return emptyMessage
  if (trimmed.length > REASON_MAX_LENGTH) {
    return `Důvod může mít nejvýše ${REASON_MAX_LENGTH} znaků.`
  }
  return undefined
}

/** A determined value with its reason, as both determination dialogs take it. */
export function checkEntry(value: string, reason: string) {
  return {
    valueError: value ? undefined : "Vyberte hodnotu.",
    reasonError: checkReason(reason),
  }
}
