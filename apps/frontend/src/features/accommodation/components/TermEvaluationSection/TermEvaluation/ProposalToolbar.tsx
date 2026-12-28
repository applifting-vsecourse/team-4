import { IconRefresh } from "@tabler/icons-react"

import { PendingButton } from "@/components/PendingButton"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import { STATUS_BADGE, type EvaluationStatus } from "@/features/accommodation/lib/proposal"

type ProposalToolbarProps = {
  /** The selected term's dates, already formatted. */
  dates?: string
  status: EvaluationStatus
  mode: "automatic" | "manual"
  evaluatedAt?: string
  /** People the proposal suggests to accept. */
  suitable: number
  /** The bulk confirmation; offered only when the proposal can be confirmed. */
  onConfirmAll?: () => void
  onRecalculate?: () => void
}

/** The selected term's proposal: when it was made and what can be done with it. */
export function ProposalToolbar({
  dates,
  status,
  mode,
  evaluatedAt,
  suitable,
  onConfirmAll,
  onRecalculate,
}: ProposalToolbarProps) {
  const isRunning = status === "running"
  const badge = STATUS_BADGE[status]
  const recalculateLabel = isRunning
    ? evaluatedAt
      ? "Přepočítává se…"
      : "Vytváří se návrh…"
    : status === "none"
      ? "Vytvořit návrh"
      : "Přepočítat"

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{dates}</p>
          {status === "current" ? <Badge variant={badge.variant}>{badge.label}</Badge> : null}
        </div>
        {status === "current" && evaluatedAt ? (
          <p className="text-sm text-muted-foreground">
            Návrh z {evaluatedAt} · Aktualizuje se {mode === "automatic" ? "automaticky" : "ručně"}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {onConfirmAll ? (
          <>
            <Button onClick={onConfirmAll}>Potvrdit navržené ({suitable})</Button>
            <PendingButton
              variant="outline"
              isPending={isRunning}
              icon={<IconRefresh />}
              onClick={onRecalculate}
            >
              Přepočítat
            </PendingButton>
          </>
        ) : onRecalculate ? (
          <PendingButton
            isPending={isRunning}
            icon={isRunning ? undefined : <IconRefresh />}
            onClick={onRecalculate}
          >
            {recalculateLabel}
          </PendingButton>
        ) : null}
      </div>
    </div>
  )
}
