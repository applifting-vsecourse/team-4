import { IconHistory } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { HistoryEntryBody } from "@/features/accommodation/components/EvaluationHistory/HistoryEntryBody"
import { type HistoryEntry } from "@/features/accommodation/lib/evaluationTypes"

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
