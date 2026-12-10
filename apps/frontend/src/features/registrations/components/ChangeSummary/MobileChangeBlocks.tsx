import {
  type AffectedTerm,
  type ChangedValue,
  type MoneyLine,
} from "@/features/registrations/components/ChangeSummary/lib/changeSummaryTypes"
import { TermStateBadge } from "@/features/registrations/components/ChangeSummary/TermStateBadge"

type MobileChangeBlocksProps = {
  values: ChangedValue[]
  terms: AffectedTerm[]
  money: MoneyLine[]
}

/** The change as labelled blocks for phones, in place of the comparison tables. */
export function MobileChangeBlocks({ values, terms, money }: MobileChangeBlocksProps) {
  return (
    <div className="space-y-3 sm:hidden">
      {values.map((value) => (
        <div
          key={value.label}
          className="min-w-0 space-y-2 text-left"
        >
          <p className="font-medium">{value.label}</p>
          <dl className="space-y-2">
            <div className="min-w-0 space-y-1">
              <dt className="text-muted-foreground">Původně</dt>
              <dd className="min-w-0 break-all whitespace-pre-line">{value.original}</dd>
            </div>
            <div className="min-w-0 space-y-1">
              <dt className="text-muted-foreground">Nově</dt>
              <dd className="min-w-0 font-medium break-all whitespace-pre-line">
                {value.proposed}
              </dd>
            </div>
          </dl>
        </div>
      ))}
      {terms.map((term) => (
        <div
          key={term.id}
          className="min-w-0 space-y-2 text-left"
        >
          <div className="min-w-0 break-words">
            <p className="font-medium">{term.label}</p>
            <p className="text-muted-foreground">
              {term.dates} · <span className="font-mono">{term.price}</span>
            </p>
          </div>
          <dl className="space-y-2">
            <div className="space-y-1">
              <dt className="text-muted-foreground">Původně</dt>
              <dd>
                <TermStateBadge state={term.original} />
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-muted-foreground">Nově</dt>
              <dd className="font-medium">
                <TermStateBadge state={term.proposed} />
              </dd>
            </div>
          </dl>
        </div>
      ))}
      {money.map((line) => (
        <div
          key={line.label}
          className="min-w-0 space-y-2 text-left"
        >
          <p className="font-medium">{line.label}</p>
          <dl className="space-y-2">
            <div className="min-w-0 space-y-1">
              <dt className="text-muted-foreground">Původně</dt>
              <dd className="min-w-0 font-mono break-all">{line.original}</dd>
            </div>
            <div className="min-w-0 space-y-1">
              <dt className="text-muted-foreground">Nově</dt>
              <dd className="min-w-0 font-mono font-medium break-all">{line.proposed}</dd>
            </div>
          </dl>
        </div>
      ))}
    </div>
  )
}
