import { IconChevronDown } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { formatPhone } from "@/lib/phone"

import {
  ChangeSummary,
  type ChangeSummaryProps,
} from "@/features/registrations/components/ChangeSummary/ChangeSummary"

export type HistoryEntry = {
  id: string
  /** Already formatted, e.g. "30. 10. 2026 14:05". */
  at: string
  /** Submission time for a request that was later approved or rejected. */
  submittedAt?: string
  /** E.g. "Odhlášení z termínů Turnus 1 a Turnus 2 schváleno". */
  text: string
  /** The participant detail separates the event from its outcome. */
  event?: string
  outcome?: string
  /** Present only when this event changes one or more terms. */
  affectedTerms?: string
  /** Who made it (F10-1), e.g. "Účastník" or "Organizátor Petr Svoboda". */
  author: string
  /** The original and new values of this change. */
  summary: ChangeSummaryProps
}

export function CompactHistoryEntry({
  entry,
  open: isOpen,
  expandable: isExpandable,
  onOpenChange,
}: {
  entry: HistoryEntry
  open: boolean
  expandable: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const summary = {
    ...entry.summary,
    values: entry.summary.values?.map((value) =>
      value.label === "Telefon"
        ? {
            ...value,
            original: formatParticipantPhone(value.original),
            proposed: formatParticipantPhone(value.proposed),
          }
        : value,
    ),
  }
  const description = entry.event ?? entry.text
  const timestamp = entry.submittedAt
    ? `odesláno ${formatCompactTime(entry.submittedAt)} · rozhodnuto ${formatCompactTime(entry.at)}`
    : formatCompactTime(entry.at)
  const details = (
    <div className="pt-2">
      <ChangeSummary
        {...summary}
        headingLevel={4}
        compact
        mobileBlocks
      />
    </div>
  )

  return (
    <>
      <div className="space-y-1 break-words">
        <h3 className="font-medium">
          {description}
          {entry.outcome ? ` · ${entry.outcome}` : null}
        </h3>
        <p className="text-muted-foreground">
          {entry.author} · {timestamp}
        </p>
        {entry.affectedTerms ? (
          <p className="text-muted-foreground">Termíny: {entry.affectedTerms}</p>
        ) : null}
      </div>
      {isExpandable ? (
        <Collapsible
          open={isOpen}
          onOpenChange={onOpenChange}
        >
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="group -ms-2 mt-1"
            >
              {isOpen ? "Skrýt změny" : "Zobrazit změny"}
              <IconChevronDown
                aria-hidden
                className="transition-transform group-data-[state=open]:rotate-180"
              />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>{details}</CollapsibleContent>
        </Collapsible>
      ) : (
        details
      )}
    </>
  )
}

function formatParticipantPhone(value: string) {
  return value.trim() ? formatPhone(value) : "Neuvedeno"
}

function formatCompactTime(value: string) {
  return value.replace(/ (\d{1,2}:\d{2})$/, " v $1")
}
