import { useState } from "react"
import { IconChevronDown } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import { ChangeSummary } from "@/features/registrations/components/ChangeSummary/ChangeSummary"
import {
  CompactHistoryEntry,
  type HistoryEntry,
} from "@/features/registrations/components/RegistrationHistory/CompactHistoryEntry"

// Detail přihlášky → Historie změn (F35-2a, F10-1), for the participant and
// the organizer: the executed, approved and rejected changes of the
// registration, newest first, each with its author and original and new values.
// A single participant entry starts open; multiple entries expand individually.
// Design only: every value is passed in.
export function RegistrationHistory({
  entries,
  compact: isCompact = false,
  openId,
}: {
  entries: HistoryEntry[]
  /** Compact metadata and spacing for the participant detail. */
  compact?: boolean
  /** Open the entry targeted by a participant notification. */
  openId?: string
}) {
  const [expandedEntries, setExpandedEntries] = useState<Record<string, boolean>>({})
  return (
    <ul className={`${isCompact ? "space-y-5" : "divide-y divide-border"} text-sm`}>
      {entries.map((entry) => (
        <li
          key={entry.id}
          id={isCompact ? entry.id : undefined}
          className={isCompact ? "scroll-mt-20" : "py-2 first:pt-0 last:pb-0"}
        >
          {isCompact ? (
            <CompactHistoryEntry
              entry={entry}
              open={expandedEntries[entry.id] ?? (entries.length === 1 || entry.id === openId)}
              expandable={entries.length > 1}
              onOpenChange={(isOpen) =>
                setExpandedEntries((current) => ({ ...current, [entry.id]: isOpen }))
              }
            />
          ) : (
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
          )}
        </li>
      ))}
    </ul>
  )
}
