import { IconHistory } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { HistoryEntryBody } from "@/features/accommodation/components/EvaluationHistory/HistoryEntryBody"

type HistoryBase = {
  id: string
  /** Already formatted, e.g. "dnes 14:32". */
  at: string
  /** Who did it, e.g. "Marie Králová"; "Automaticky" for a run the system started. */
  author: string
}

/** A stored run of the evaluation (accommodation_run). */
export type HistoryRun = HistoryBase & {
  kind: "run"
  termLabel: string
  status: "solved" | "infeasible" | "timeout" | "failed"
  /** E.g. "11 vhodných · 3 neubytovatelní · 2 ruční určení". */
  summary?: string
}

/** A manual change of position (accommodation_intervention, kind position). */
export type HistoryMove = HistoryBase & {
  kind: "move"
  person: string
  /** E.g. "1. turnus · fronta Žena". */
  queueLabel: string
  fromPosition: number
  toPosition: number
  reason: string
}

/** A determination of the effective value (accommodation_intervention, kind manual_value). */
export type HistoryDetermination = HistoryBase & {
  kind: "determination"
  person: string
  answer: string
  value: string
  reason: string
}

/** One person's decision in one term, individual or from a bulk confirmation. */
export type HistoryDecision = HistoryBase & {
  kind: "decision"
  person: string
  termLabel: string
  fromState: string
  toState: string
  /** The proposal or the individual decision used, e.g. "Hromadně z návrhu z 14:32". */
  basis: string
}

/** A bulk confirmation of a term's proposal, one entry for the whole batch. */
export type HistoryBulk = HistoryBase & {
  kind: "bulk"
  termLabel: string
  count: number
  /** E.g. "Návrh z 14:32". */
  basis: string
}

export type HistoryEntry =
  HistoryRun | HistoryMove | HistoryDetermination | HistoryDecision | HistoryBulk

export type EvaluationHistoryProps = {
  /** E.g. "Historie termínu" or "Historie vyhodnocení". */
  title: string
  entries: HistoryEntry[]
  /** The history of another term is still on its way; none of its entries are shown. */
  isLoading?: boolean
  /** The history could not be loaded; never shown as an empty history. */
  isLoadFailed?: boolean
  onRetry?: () => void
  /** Opens the evidence of a run; without it the run has no "Doklad". */
  onOpenRun?: (runId: string) => void
  /** Older entries exist on the server; absent when the whole history is shown. */
  more?: {
    onLoad: () => void
    isLoading: boolean
    /** The older entries could not be loaded; the ones shown stay. */
    isFailed: boolean
  }
}

// The immutable record of runs, order changes, determinations and decisions,
// newest first. No entry can be edited or deleted. Design only: every value is
// passed in.
export function EvaluationHistory({
  title,
  entries,
  isLoading = false,
  isLoadFailed = false,
  onRetry,
  onOpenRun,
  more,
}: EvaluationHistoryProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <LoadingBlock
            label="Načítání historie"
            className="space-y-3"
          >
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </LoadingBlock>
        ) : isLoadFailed ? (
          <LoadError
            title="Historii se nepodařilo načíst"
            onRetry={onRetry}
          />
        ) : entries.length === 0 ? (
          <EmptyState
            icon={IconHistory}
            title="Historie zatím neobsahuje záznamy"
          />
        ) : (
          <ol className="divide-y divide-border text-sm">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="space-y-2 py-3 first:pt-0 last:pb-0"
              >
                <p className="text-muted-foreground">
                  {entry.at} · {entry.author}
                </p>
                <HistoryEntryBody
                  entry={entry}
                  onOpenRun={onOpenRun}
                />
              </li>
            ))}
          </ol>
        )}
        {more && !isLoadFailed && !isLoading ? (
          <div className="pt-4">
            {more.isFailed && !more.isLoading ? (
              <LoadError
                title="Starší záznamy se nepodařilo načíst"
                onRetry={more.onLoad}
              />
            ) : (
              <Button
                variant="outline"
                onClick={more.onLoad}
                disabled={more.isLoading}
              >
                {more.isLoading ? "Načítání…" : "Zobrazit starší záznamy"}
              </Button>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
