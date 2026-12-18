import { type TermCapacity } from "@/features/accommodation/lib/evaluationTypes"

// One term's participation and capacity (F17-1), with the bed split and
// proposal usage kept secondary to the main counts.
export function TermCapacitySummary({
  term,
  proposalIsCurrent: isProposalCurrent,
}: {
  term: TermCapacity
  proposalIsCurrent: boolean
}) {
  const capacity = term.baseBeds + term.extraBeds

  return (
    <dl className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <div className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
        <dt className="text-sm text-muted-foreground">Potvrzení</dt>
        <dd className="font-mono font-medium tabular-nums">{term.confirmed}</dd>
        <span
          aria-hidden="true"
          className="ml-1 text-muted-foreground"
        >
          ·
        </span>
      </div>
      <div className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
        <dt className="text-sm text-muted-foreground">Čekají</dt>
        <dd className="font-mono font-medium tabular-nums">{term.pending}</dd>
        <span
          aria-hidden="true"
          className="ml-1 text-muted-foreground"
        >
          ·
        </span>
      </div>
      <div className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
        <dt className="text-sm text-muted-foreground">Náhradníci</dt>
        <dd className="font-mono font-medium tabular-nums">{term.waitlisted}</dd>
        <span
          aria-hidden="true"
          className="ml-1 text-muted-foreground"
        >
          ·
        </span>
      </div>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
        <dt className="text-sm whitespace-nowrap text-muted-foreground">Kapacita</dt>
        {term.hasRooms ? (
          <dd className="inline-flex flex-wrap items-baseline gap-x-1.5">
            <span className="font-mono font-medium tabular-nums">{capacity}</span>
            <span className="text-sm text-muted-foreground">
              ({term.baseBeds} lůžek + {term.extraBeds} přistýlek)
            </span>
            {term.proposal ? (
              <span className="text-sm text-muted-foreground">
                · {isProposalCurrent ? "Návrh obsazuje" : "Poslední návrh obsazoval"}{" "}
                {term.proposal.baseUsed} lůžek + {term.proposal.extraUsed} přistýlek
              </span>
            ) : null}
          </dd>
        ) : (
          <dd className="text-sm text-muted-foreground">není evidovaná</dd>
        )}
      </div>
    </dl>
  )
}
