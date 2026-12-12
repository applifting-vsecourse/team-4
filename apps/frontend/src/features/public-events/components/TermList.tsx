import { Badge } from "@/components/ui/badge"

export type PublicEventDetailTerm = {
  id: string
  label: string
  dates: string
  // Already formatted, e.g. "2 400 Kč".
  price: string
  // Shown only when the organizer allows public free spots, e.g. "Volná místa: 12".
  // No such setting exists yet, so the detail never sets it.
  freeSpots?: string
  // Capacity is full or zero: a registration still lands among the substitutes.
  isWaitlist?: boolean
}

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
