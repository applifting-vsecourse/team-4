import { formatCalendarRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { type TermParticipation } from "@/lib/participation"

import { type AvailableTerm } from "@/features/registrations/api/participantRegistrationSchemas"
import { type HeldTerm } from "@/features/registrations/lib/changeSummary"

/**
 * A term of the event in the one list of terms. A held term is preselected and
 * carries its participation; unticking it cancels it. Another term is ticked to
 * add it next to the held ones.
 */
export type FormTerm = {
  id: string
  label: string
  startDate: string
  endDate: string
  /** Already formatted, e.g. "20. 11. – 22. 11. 2026 · 2 400 Kč". */
  details: string
  /** The participation in a held term; null for a term the registration does not hold. */
  status: TermParticipation | null
}

/** Every term of the event in one list by start; the held ones carry their participation. */
export function toFormTerms(active: HeldTerm[], availableTerms: AvailableTerm[]): FormTerm[] {
  const held = new Map(active.map((term) => [term.termId, term]))
  const all = [
    ...availableTerms,
    ...active.filter((own) => !availableTerms.some((other) => other.termId === own.termId)),
  ].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.termId.localeCompare(b.termId))
  return all.map((term) => ({
    id: term.termId,
    label: term.label,
    startDate: term.startDate,
    endDate: term.endDate,
    details: `${formatCalendarRange(term.startDate, term.endDate)} · ${formatCzk(held.get(term.termId)?.priceMinor ?? term.priceMinor)}`,
    status: held.get(term.termId)?.status ?? null,
  }))
}

/** A part a link lands on: its title clears the sticky header. */
export const CHANGE_PART_CLASS = "scroll-mt-32"

// The first invalid field in page order, once the errors are rendered.
export function focusFirstInvalid(form: HTMLFormElement) {
  requestAnimationFrame(() => {
    const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]')
    // A radio group is focused on its chosen option, else on its first.
    const field = invalid?.matches('[role="radiogroup"]')
      ? (invalid.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]') ??
        invalid.querySelector<HTMLElement>('[role="radio"]'))
      : invalid
    field?.focus({ preventScroll: true })
    field?.scrollIntoView({ block: "center", behavior: "smooth" })
  })
}
