import { useId } from "react"

import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { Notice } from "@/components/Notice"
import { Badge } from "@/components/ui/badge"
import { formatCalendarRange } from "@/lib/date"

import type { ParticipantTermPlacement } from "@/features/accommodation/api/participantPlacementSchemas"
import { wishStateBadge } from "@/features/accommodation/lib/roomProposalView"

export function TermPlacement({
  term,
  compact: isCompact = false,
}: {
  term: ParticipantTermPlacement
  compact?: boolean
}) {
  const headingId = useId()

  if (isCompact) {
    return (
      <div className="space-y-2 text-sm">
        {term.isPublished ? (
          <p className="wrap-break-word">
            {term.room ? (
              <>
                Ubytování: <span className="font-medium">{term.room.label}</span>
              </>
            ) : (
              "Pokoj zatím nepřiřazen"
            )}
          </p>
        ) : (
          <p className="text-muted-foreground">Rozdělení pokojů zatím není zveřejněné.</p>
        )}
        {term.isPublished && term.wishes.length > 0 ? (
          <div className="space-y-1">
            <h2
              id={`${headingId}-wishes`}
              className="text-sm font-semibold"
            >
              Stav přání pro tento termín
            </h2>
            <ul
              aria-labelledby={`${headingId}-wishes`}
              className="space-y-1"
            >
              {term.wishes.map((wish) => {
                const badge = wishStateBadge(wish.state)
                return (
                  <li
                    key={wish.registrationId}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
                  >
                    <span className="min-w-0 wrap-break-word">{wish.name}</span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : term.isPublished ? (
          <p className="text-sm text-muted-foreground">
            Pro tento termín nemáte žádné přání na spolubydlící.
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-3 not-first:border-t not-first:border-border not-first:pt-6"
    >
      <div className="space-y-1">
        <h3
          id={headingId}
          className="text-sm font-semibold wrap-break-word"
        >
          {term.label}
        </h3>
        <p className="text-sm text-muted-foreground">
          {formatCalendarRange(term.startDate, term.endDate)}
        </p>
      </div>
      {!term.isPublished ? (
        <Notice
          tone="info"
          title="Rozdělení pokojů zatím není zveřejněné."
        />
      ) : (
        <>
          <DefinitionList>
            <DefinitionRow label="Pokoj">
              {term.room ? (
                <span className="font-medium wrap-break-word">{term.room.label}</span>
              ) : (
                "Pokoj zatím není přidělen"
              )}
            </DefinitionRow>
          </DefinitionList>
          <div className="space-y-2">
            <h4
              id={`${headingId}-wishes`}
              className="text-sm text-muted-foreground"
            >
              Přání na spolubydlící
            </h4>
            {term.wishes.length === 0 ? (
              <p className="text-sm">Pro tento termín nemáte žádné přání na spolubydlící.</p>
            ) : (
              <ul
                aria-labelledby={`${headingId}-wishes`}
                className="space-y-2"
              >
                {term.wishes.map((wish) => {
                  const badge = wishStateBadge(wish.state)
                  return (
                    <li
                      key={wish.registrationId}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm"
                    >
                      <span className="min-w-0 wrap-break-word">{wish.name}</span>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  )
}
