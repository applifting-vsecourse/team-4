import { useState } from "react"
import { IconEye, IconSparkles } from "@tabler/icons-react"

import { FormError } from "@/components/FormError"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageSection } from "@/components/PageSection"
import { PendingButton } from "@/components/PendingButton"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import type { RoomProposalStatus } from "@/features/accommodation/api/roomProposalSchemas"
import { RoomSplitRulesDialog } from "@/features/accommodation/components/RoomProposalSection/RoomSplitRulesDialog"
import {
  PROPOSAL_STATUS_BADGE,
  proposalChangeSummary,
  type RoomProposalLayout,
} from "@/features/accommodation/lib/roomProposalView"

export function ProposalSummary({
  termLabel,
  termDates,
  mode,
  hardRule,
  status = "none",
  layout,
  isShownStale = false,
  proposedAt,
  scheduledAt,
  isLoading = false,
  isLoadFailed = false,
  isSwitching = false,
  isRunning = false,
  proposeError,
  onPropose,
  onViewProposal,
  onRetryLoad,
  organizationId,
  eventId,
}: {
  termLabel?: string
  termDates?: string
  mode?: "automatic" | "manual"
  hardRule?: string
  status?: RoomProposalStatus
  layout?: RoomProposalLayout
  isShownStale?: boolean
  proposedAt?: string
  scheduledAt?: string
  isLoading?: boolean
  isLoadFailed?: boolean
  isSwitching?: boolean
  isRunning?: boolean
  proposeError?: string
  onPropose?: () => void
  onViewProposal?: () => void
  onRetryLoad?: () => void
  organizationId: string
  eventId: string
}) {
  const [isRulesOpen, setIsRulesOpen] = useState(false)
  const badge = PROPOSAL_STATUS_BADGE[status]
  const canRetry = status === "stale" || status === "failed" || status === "timeout"
  const isStaleView = status === "stale" || isShownStale
  const summary = layout
    ? status === "applied"
      ? "Návrh už byl použit."
      : isStaleView
        ? "Podklady se od návrhu změnily."
        : layout.isEmpty
          ? "V termínu nejsou potvrzení účastníci."
          : `Oproti uloženému rozdělení: ${proposalChangeSummary(layout.summary) ?? "beze změn"}.`
    : scheduledAt
      ? `Návrh se spustí ${scheduledAt}.`
      : mode === "automatic"
        ? "Návrh vznikne automaticky po změně podkladů."
        : "Návrh zatím nevznikl."

  return (
    <PageSection title="Návrh pokojů">
      {isLoadFailed ? (
        <LoadError
          title="Návrh pokojů se nepodařilo načíst"
          onRetry={onRetryLoad}
        />
      ) : isLoading ? (
        <LoadingBlock label="Načítání stavu návrhu pokojů">
          <Skeleton className="h-20 w-full" />
        </LoadingBlock>
      ) : (
        <Card
          padding="summary"
          inert={isSwitching}
          aria-busy={isSwitching}
        >
          <CardContent padding="responsive">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {termLabel ? <p className="font-medium">{termLabel}</p> : null}
                  {status !== "none" ? <Badge variant={badge.variant}>{badge.label}</Badge> : null}
                </div>
                {termDates ? <p className="text-sm text-muted-foreground">{termDates}</p> : null}
                <p className="text-sm text-muted-foreground">{summary}</p>
                {hardRule ? <p className="text-sm text-muted-foreground">{hardRule}</p> : null}
                {layout && proposedAt ? (
                  <p className="text-xs text-muted-foreground">Návrh vytvořen {proposedAt}</p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2 sm:ml-auto sm:justify-end">
                {layout && !isStaleView ? (
                  <Button
                    variant="default"
                    onClick={onViewProposal}
                  >
                    <IconEye aria-hidden="true" />
                    Zobrazit návrh
                  </Button>
                ) : (
                  <PendingButton
                    variant="default"
                    isPending={isRunning}
                    icon={<IconSparkles aria-hidden="true" />}
                    onClick={onPropose}
                  >
                    {isRunning
                      ? "Navrhuje se…"
                      : isStaleView
                        ? "Vytvořit nový návrh"
                        : "Navrhnout pokoje"}
                  </PendingButton>
                )}
                {layout && isStaleView ? (
                  <Button
                    variant="outline"
                    onClick={onViewProposal}
                  >
                    Zobrazit starý návrh
                  </Button>
                ) : null}
                <Button
                  variant="disclosure"
                  onClick={() => setIsRulesOpen(true)}
                >
                  Upravit pravidla
                </Button>
                {layout && !isStaleView && (canRetry || isRunning) ? (
                  <PendingButton
                    variant="outline"
                    isPending={isRunning}
                    icon={<IconSparkles aria-hidden="true" />}
                    onClick={onPropose}
                  >
                    {isRunning ? "Navrhuje se…" : "Navrhnout pokoje"}
                  </PendingButton>
                ) : null}
              </div>
            </div>
            {proposeError ? (
              <div className="mt-3">
                <FormError
                  title="Návrh pokojů se nepodařilo spustit"
                  message={proposeError}
                />
              </div>
            ) : null}
          </CardContent>
        </Card>
      )}
      <RoomSplitRulesDialog
        organizationId={organizationId}
        eventId={eventId}
        isOpen={isRulesOpen}
        onOpenChange={setIsRulesOpen}
      />
    </PageSection>
  )
}
