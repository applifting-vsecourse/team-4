import { Badge } from "@/components/ui/badge"

import { type PublicEventDetailTerm } from "@/features/public-events/lib/publicEventDetail"

export function TermList({ terms }: { terms: PublicEventDetailTerm[] }) {
  return (
    <ul className="divide-y">
      {terms.map((term) => (
        <li
          key={term.id}
          className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-semibold wrap-break-word">{term.label}</p>
            <p className="text-sm text-muted-foreground">{term.dates}</p>
            <div className="flex flex-wrap gap-1.5 empty:hidden">
              {term.isWaitlist ? <Badge variant="warning">Jen náhradníci</Badge> : null}
              {term.freeSpots ? <Badge variant="secondary">{term.freeSpots}</Badge> : null}
            </div>
          </div>
          <p className="font-mono text-lg font-semibold">{term.price}</p>
        </li>
      ))}
    </ul>
  )
}
