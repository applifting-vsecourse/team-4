import type { ReactNode } from "react"
import { IconBed, IconSparkles, IconUsers } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { FormError } from "@/components/FormError"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Notice } from "@/components/Notice"
import { PendingButton } from "@/components/PendingButton"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import type { RoomProposalStatus } from "@/features/accommodation/api/roomProposalSchemas"
import { EmptyRooms } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/EmptyRooms"
import { LockConflicts } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/LockConflicts"
import { OccupiedRooms } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/OccupiedRooms"
import { ProposalResultSummary } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/ProposalResultSummary"
import { ProposalStatusNotice } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/ProposalStatusNotice"
import { UnplacedList } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/UnplacedList"
import { RoomProposalFrame } from "@/features/accommodation/components/RoomProposalSection/RoomProposalFrame"
import { useShownLabels } from "@/features/accommodation/lib/attributeLabelsContext"
import type { EvaluationTerm } from "@/features/accommodation/lib/evaluationTypes"
import {
  PROPOSAL_STATUS_BADGE,
  proposalChangeSummary,
  type RoomProposalLayout,
} from "@/features/accommodation/lib/roomProposalView"

export type RoomProposalProps = {
  terms: EvaluationTerm[]
  selectedTermId: string
  mode: "automatic" | "manual"
  status: RoomProposalStatus
  /** The shown layout: the last usable proposal of the term. */
  layout?: RoomProposalLayout
  /** When the shown layout was proposed, e.g. "dnes 14:32". */
  proposedAt?: string
  /** The shown layout no longer matches the term (a later run failed after a change). */
  isShownStale?: boolean
  hasApplyAction?: boolean
  /** The hard attribute, e.g. "Pohlaví"; for the reason H. */
  attribute?: string | null
  /** The rule stored with the shown calculation, independent of current settings. */
  proposalHardAttribute?: string | null
  /** The term could not be loaded; nothing else is shown as valid. */
  isLoadFailed?: boolean
  /** The term is loading: the term tabs stay, the content is a placeholder. */
  isLoading?: boolean
  /** Another term is loading: the previous one stays shown but inert. */
  isSwitching?: boolean
  onPropose?: () => void
  /**
   * "Použít návrh" beside "Navrhnout pokoje". Always rendered: the action hides
   * its own button, so its dialog outlives a refetch that makes the proposal
   * stale.
   */
  applyAction?: ReactNode
  /** "Navrhnout pokoje" was refused or failed, already worded; the shown data stay. */
  proposeError?: string
  onRetryLoad?: () => void
}

// The room proposal of one term, kept apart from the saved placements: who goes
// to which room, who has no room and why, and what would change. Proposing
// never changes a saved placement or a participation. Design only: every value
// is passed in.
export function RoomProposal({
  terms,
  selectedTermId,
  mode,
  status,
  layout,
  proposedAt,
  isShownStale = false,
  hasApplyAction = false,
  attribute,
  proposalHardAttribute = null,
  isLoadFailed = false,
  isLoading = false,
  isSwitching = false,
  onPropose,
  applyAction,
  proposeError,
  onRetryLoad,
}: RoomProposalProps) {
  const labels = useShownLabels()
  const selectedTerm = terms.find((term) => term.id === selectedTermId)
  const isRunning = status === "running"
  const badge = PROPOSAL_STATUS_BADGE[status]
  const shownHardAttribute = layout ? proposalHardAttribute : null
  const shownAttributeLabel = layout
    ? shownHardAttribute
      ? labels.attribute(shownHardAttribute)
      : null
    : attribute

  const content = (
    <>
      {isLoadFailed ? (
        <LoadError
          title="Návrh pokojů se nepodařilo načíst"
          onRetry={onRetryLoad}
        />
      ) : isLoading ? (
        <LoadingBlock label="Načítání návrhu pokojů">
          <Skeleton className="h-96 w-full" />
        </LoadingBlock>
      ) : (
        <div
          className="space-y-4"
          inert={isSwitching}
          aria-busy={isSwitching}
        >
          <Card>
            <CardContent>
              <div className="space-y-3">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">
                        {selectedTerm?.label}, {selectedTerm?.dates}
                      </p>
                      {status === "none" ? null : (
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      )}
                    </div>
                    {layout && !isShownStale && status !== "applied" ? (
                      <p className="text-base font-semibold">
                        {proposalChangeSummary(layout.summary) ?? "Beze změn"}
                      </p>
                    ) : null}
                    {layout ? <ProposalResultSummary layout={layout} /> : null}
                    {proposedAt ? (
                      <p className="text-xs text-muted-foreground">Návrh vytvořen {proposedAt}</p>
                    ) : null}
                    {layout && shownHardAttribute ? (
                      <p className="text-sm text-muted-foreground">
                        {`Rozdělení podle ${labels.attribute(shownHardAttribute).toLocaleLowerCase("cs")}`}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                    <PendingButton
                      variant={hasApplyAction && !isRunning ? "outline" : "default"}
                      isPending={isRunning}
                      icon={<IconSparkles />}
                      onClick={onPropose}
                    >
                      {isRunning
                        ? "Navrhuje se…"
                        : isShownStale || status === "stale"
                          ? "Vytvořit nový návrh"
                          : "Navrhnout pokoje"}
                    </PendingButton>
                    {applyAction}
                  </div>
                </div>
                <ProposalStatusNotice
                  status={status}
                  mode={mode}
                  hasLayout={layout !== undefined}
                  isShownStale={isShownStale}
                />
                {proposeError ? (
                  <FormError
                    title="Návrh pokojů se nepodařilo spustit"
                    message={proposeError}
                  />
                ) : null}
              </div>
            </CardContent>
          </Card>

          {layout ? (
            layout.isEmpty ? (
              <>
                <EmptyState
                  icon={IconUsers}
                  title="V termínu nejsou potvrzení účastníci"
                />
                <EmptyRooms
                  layout={layout}
                  hardAttribute={shownHardAttribute}
                />
              </>
            ) : layout.rooms.length === 0 ? (
              <>
                <EmptyState
                  icon={IconBed}
                  title="Termín nemá dostupný pokoj"
                />
                {layout.unplaced.length > 0 ? (
                  <UnplacedList
                    layout={layout}
                    attribute={shownAttributeLabel}
                    hardAttribute={shownHardAttribute}
                    showPendingChanges={status !== "applied" && !isShownStale}
                  />
                ) : null}
                {layout.lockConflicts.length > 0 ? (
                  <LockConflicts
                    layout={layout}
                    hardAttribute={shownHardAttribute}
                  />
                ) : null}
              </>
            ) : (
              <>
                {!layout.isComplete ? (
                  <Notice
                    tone="warning"
                    title="Rozdělení nemusí být nejlepší možné"
                  >
                    Výpočet nestihl v časovém limitu prověřit všechny možnosti; rozdělení dodržuje
                    všechna pravidla.
                  </Notice>
                ) : null}
                <OccupiedRooms
                  layout={layout}
                  hardAttribute={shownHardAttribute}
                  showPendingChanges={status !== "applied" && !isShownStale}
                />
                {layout.unplaced.length > 0 ? (
                  <UnplacedList
                    layout={layout}
                    attribute={shownAttributeLabel}
                    hardAttribute={shownHardAttribute}
                    showPendingChanges={status !== "applied" && !isShownStale}
                  />
                ) : null}
                <EmptyRooms
                  layout={layout}
                  hardAttribute={shownHardAttribute}
                />
                {layout.lockConflicts.length > 0 ? (
                  <LockConflicts
                    layout={layout}
                    hardAttribute={shownHardAttribute}
                  />
                ) : null}
              </>
            )
          ) : null}
        </div>
      )}
    </>
  )

  return <RoomProposalFrame>{content}</RoomProposalFrame>
}
