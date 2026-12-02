import { useState } from "react"
import { IconChevronDown } from "@tabler/icons-react"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Notice } from "@/components/Notice"
import { ParticipationBadge } from "@/components/ParticipationBadge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Skeleton } from "@/components/ui/skeleton"
import { type TermParticipation } from "@/lib/participation"

import { ProgrammeList, type ProgrammeDay } from "@/features/programme/components/ProgrammeList"

export type ParticipantProgrammeTerm = {
  id: string
  label: string
  /** Formatted range, e.g. "6. 11. – 8. 11. 2026". */
  dates: string
  status: Exclude<TermParticipation, "cancelled">
  days: ProgrammeDay[]
  /** The programme of this term could not be loaded. */
  isLoadFailed?: boolean
  isRetrying?: boolean
  /** The programme is still being read. */
  isLoading?: boolean
}

// Moje přihlášky → Detail přihlášky → Program termínu (F65), participant.
// One card with a folded row per term of the registration (S5-T08), so several
// terms do not repeat a large block each. An unconfirmed term shows only an
// explanation, never its content. Every value is passed in.
type ParticipantProgrammeProps = {
  terms: ParticipantProgrammeTerm[]
  onRetry?: (termId: string) => void
}

export function ParticipantProgramme({ terms, onRetry }: ParticipantProgrammeProps) {
  const [openTerms, setOpenTerms] = useState<Record<string, boolean>>({})

  // Every term released: there is no programme to show.
  if (terms.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Program</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Rows, not a list: the term list above stays the one list of the registration's terms. */}
        <div className="divide-y">
          {terms.map((term) => (
            <div
              key={term.id}
              className="py-2 first:pt-0 last:pb-0"
            >
              <Collapsible
                open={openTerms[term.id] ?? false}
                onOpenChange={(isOpen) =>
                  setOpenTerms((current) => ({ ...current, [term.id]: isOpen }))
                }
              >
                <CollapsibleTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    className="group h-auto min-h-12 w-full justify-between text-left whitespace-normal"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <IconChevronDown
                        aria-hidden
                        className="size-4 shrink-0 transition-transform group-data-[state=closed]:-rotate-90 motion-reduce:transition-none"
                      />
                      <span className="min-w-0 space-y-1">
                        <span className="block font-semibold wrap-break-word">
                          {/* The name says whose programme it is; the card title says it to the eye. */}
                          <span className="sr-only">Program – {term.label}</span>
                          <span aria-hidden>{term.label}</span>
                        </span>
                        <span className="block text-sm font-normal text-muted-foreground">
                          {term.dates}
                        </span>
                      </span>
                    </span>
                    <ParticipationBadge status={term.status} />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-3 mb-2">
                  {term.status !== "confirmed" ? (
                    <Notice
                      tone="info"
                      title="Program je dostupný až po potvrzení účasti v tomto termínu."
                    />
                  ) : term.isLoading ? (
                    <LoadingBlock label="Načítání programu">
                      <Skeleton className="h-24 w-full" />
                    </LoadingBlock>
                  ) : term.isLoadFailed ? (
                    <LoadError
                      title="Program se nepodařilo načíst"
                      onRetry={() => onRetry?.(term.id)}
                      isRetrying={term.isRetrying}
                    />
                  ) : term.days.length === 0 ? (
                    <p className="text-sm">Program zatím není připravený.</p>
                  ) : (
                    <ProgrammeList
                      days={term.days}
                      initialOpenDayId={term.days.find((day) => day.items.length > 0)?.id}
                    />
                  )}
                </CollapsibleContent>
              </Collapsible>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
