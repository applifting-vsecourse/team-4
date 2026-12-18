import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import {
  type HistoryEntry,
  type HistoryRun,
} from "@/features/accommodation/components/EvaluationHistory/EvaluationHistory"

const RUN_BADGE: Record<
  HistoryRun["status"],
  { label: string; variant: "secondary" | "destructive-subtle" }
> = {
  solved: { label: "Spočítáno", variant: "secondary" },
  infeasible: { label: "Konflikt", variant: "destructive-subtle" },
  timeout: { label: "Nedoběhlo", variant: "destructive-subtle" },
  failed: { label: "Selhalo", variant: "destructive-subtle" },
}

export function HistoryEntryBody({
  entry,
  onOpenRun,
}: {
  entry: HistoryEntry
  onOpenRun?: (runId: string) => void
}) {
  switch (entry.kind) {
    case "run":
      return (
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">Vyhodnocení · {entry.termLabel}</p>
              <Badge variant={RUN_BADGE[entry.status].variant}>
                {RUN_BADGE[entry.status].label}
              </Badge>
            </div>
            {entry.summary ? <p>{entry.summary}</p> : null}
          </div>
          {onOpenRun ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenRun(entry.id)}
            >
              Doklad
            </Button>
          ) : null}
        </div>
      )
    case "move":
      return (
        <div className="space-y-1">
          <p className="font-medium">
            Změna pořadí · {entry.person} · {entry.queueLabel}
          </p>
          <p>
            Z {entry.fromPosition}. na {entry.toPosition}. místo v pořadí termínu
          </p>
          <p className="break-words">Důvod: {entry.reason}</p>
        </div>
      )
    case "determination":
      return (
        <div className="space-y-1">
          <p className="font-medium">Určení ubytování · {entry.person}</p>
          <p>
            Odpověď {entry.answer} → ubytovat jako {entry.value}, všechny termíny
          </p>
          <p className="break-words">Důvod: {entry.reason}</p>
        </div>
      )
    case "decision":
      return (
        <div className="space-y-1">
          <p className="font-medium">
            {entry.person} · {entry.termLabel}
          </p>
          <p>
            {entry.fromState} → {entry.toState}
          </p>
          <p className="text-muted-foreground">{entry.basis}</p>
        </div>
      )
    case "bulk":
      return (
        <div className="space-y-1">
          <p className="font-medium">Hromadné potvrzení · {entry.termLabel}</p>
          <p>Potvrzeno {entry.count} účastí</p>
          <p className="text-muted-foreground">{entry.basis}</p>
        </div>
      )
  }
}
