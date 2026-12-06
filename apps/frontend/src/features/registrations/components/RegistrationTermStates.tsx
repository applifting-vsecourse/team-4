import type { ReactNode } from "react"

import { ParticipationBadge } from "@/components/ParticipationBadge"
import { type TermParticipation } from "@/lib/participation"

export type TermStateRow = {
  id: string
  label: string
  /** Already formatted date range. */
  details: string
  state: TermParticipation
  accommodation?: ReactNode
  extra?: ReactNode
}

// Moje přihlášky → Detail přihlášky → Termíny (F35-2a): every term of the
// registration with its participation, released terms included, so history
// stays visible after a cancellation. Design only: every value is passed in.
export function RegistrationTermStates({
  terms,
  compact: isCompact = false,
}: {
  terms: TermStateRow[]
  /** Tighter participant layout with only the term, status, and accommodation. */
  compact?: boolean
}) {
  if (isCompact) {
    if (terms.length === 0) {
      return <p className="text-sm text-muted-foreground">Zatím nejsou vybrané žádné termíny.</p>
    }

    return (
      <ul
        aria-label="Termíny přihlášky"
        className="space-y-4 text-sm md:space-y-5"
      >
        {terms.map((term) => (
          <li
            key={term.id}
            className="space-y-2"
          >
            <div className="flex min-w-0 items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium wrap-break-word">{term.label}</p>
                <p className="text-muted-foreground">{term.details}</p>
              </div>
              <div className="shrink-0">
                <ParticipationBadge status={term.state} />
              </div>
            </div>
            {term.accommodation ? (
              <div className="wrap-break-word">{term.accommodation}</div>
            ) : null}
            {term.extra}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul className="divide-y divide-border text-sm">
      {terms.map((term) => (
        <li
          key={term.id}
          className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <p className="font-medium wrap-break-word">{term.label}</p>
            <p className="text-muted-foreground">{term.details}</p>
            {term.extra}
          </div>
          <ParticipationBadge status={term.state} />
        </li>
      ))}
    </ul>
  )
}
