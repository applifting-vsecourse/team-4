import { IconChevronDown } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import {
  ChangeSummary,
  type ChangeSummaryProps,
} from "@/features/registrations/components/ChangeSummary"

export type HistoryEntry = {
  id: string
  /** Already formatted, e.g. "30. 10. 2026 14:05". */
  at: string
  /** E.g. "Odhlášení z termínů Turnus 1 a Turnus 2 schváleno". */
  text: string
  /** Who made it (F10-1), e.g. "Účastník" or "Organizátor Petr Svoboda". */
  author: string
  /** The original and new values, shown on request. */
  summary: ChangeSummaryProps
}

// Detail přihlášky → Historie změn (F35-2a, F10-1), for the participant and
// the organizer: the executed, approved and rejected changes of the
// registration, newest first, each with its author and, on request, the
// original and new values. Design only: every value is passed in.
export function RegistrationHistory({ entries }: { entries: HistoryEntry[] }) {
  return (
    <ul className="divide-y divide-border text-sm">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="py-2 first:pt-0 last:pb-0"
        >
          <Collapsible>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <span>{entry.text}</span>
              <span className="text-muted-foreground">
                {entry.author} · {entry.at}
              </span>
            </div>
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="group"
              >
                Původní a nové hodnoty
                <IconChevronDown
                  aria-hidden
                  className="transition-transform group-data-[state=open]:rotate-180"
                />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="pt-2">
                {/* Card titles are no headings: the sections follow the page's h1. */}
                <ChangeSummary
                  {...entry.summary}
                  headingLevel={2}
                />
              </div>
            </CollapsibleContent>
          </Collapsible>
        </li>
      ))}
    </ul>
  )
}
