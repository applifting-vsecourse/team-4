import type { ReactNode } from "react"
import { IconClipboardList } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { FormError } from "@/components/FormError"
import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Notice } from "@/components/Notice"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { EvaluationStatusAlert } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluation/EvaluationStatusAlert"
import { ProposalToolbar } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluation/ProposalToolbar"
import { TermCapacitySummary } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluation/TermCapacitySummary"
import { TermOrder } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluation/TermOrder"
import { TermEvaluationFrame } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluationFrame"
import {
  type EvaluationConflict,
  type EvaluationTerm,
  type OrderPerson,
  type PersonDecisions,
  type TermCapacity,
  type TermQueue,
} from "@/features/accommodation/lib/evaluationTypes"
import { isConfirmable, type EvaluationStatus } from "@/features/accommodation/lib/proposal"

export type TermEvaluationProps = {
  terms: EvaluationTerm[]
  selectedTermId: string
  mode: "automatic" | "manual"
  status: EvaluationStatus
  /** When the shown proposal was evaluated, e.g. "dnes 14:32". */
  evaluatedAt?: string
  /** Whether the last stored run still matches the term's current inputs. */
  proposalIsCurrent?: boolean
  conflict?: EvaluationConflict
  /** The hard attribute, e.g. "Pohlaví"; null when the event has none. */
  attribute: string | null
  capacity: TermCapacity
  queues: TermQueue[]
  people: OrderPerson[]
  /** The queue shown in the order: "all", a queue id or "manual". */
  selectedQueue?: string
  /** The result of the bulk confirmation just saved, already worded. */
  confirmedResult?: string
  /** The term could not be loaded; nothing else is shown as valid. */
  isLoadFailed?: boolean
  /** The term is loading: the term tabs stay, the content is a placeholder. */
  isLoading?: boolean
  /**
   * Another term is loading: the previous one stays shown, so the page keeps
   * its height, but it cannot be acted on until the new term arrives.
   */
  isSwitching?: boolean
  /** Below the order: the history of the term. */
  children?: ReactNode
  onSelectTerm?: (termId: string) => void
  /** With it the queue tabs follow `selectedQueue`, e.g. kept in the URL. */
  onSelectQueue?: (queue: string) => void
  onRecalculate?: () => void
  /** Creating or recalculating the proposal was refused; the shown data stay. */
  recalculateError?: string
  onRetryLoad?: () => void
  /** The bulk confirmation; without it the button is not offered. */
  onConfirmAll?: () => void
  /** The decisions per person; a missing one is not offered. */
  decisions?: PersonDecisions
  /** The person's name, e.g. as a link to the registration detail. */
  renderName?: (person: OrderPerson) => ReactNode
}

// The proposal of one term with its status, the bulk confirmation, capacity,
// the queues and the whole term order with the decisions per person. Design
// only: every value is passed in.
export function TermEvaluation({
  terms,
  selectedTermId,
  mode,
  status,
  evaluatedAt,
  proposalIsCurrent: isProposalCurrent,
  conflict,
  attribute,
  capacity,
  queues,
  people,
  selectedQueue = "all",
  confirmedResult,
  isLoadFailed = false,
  isLoading = false,
  isSwitching = false,
  children,
  onSelectTerm,
  onSelectQueue,
  onRecalculate,
  recalculateError,
  onRetryLoad,
  onConfirmAll,
  decisions = {},
  renderName,
}: TermEvaluationProps) {
  const selectedTerm = terms.find((term) => term.id === selectedTermId)
  const suitable = people.filter((person) => person.result === "suitable").length
  const canConfirm = isConfirmable(status) && suitable > 0

  return (
    <TermEvaluationFrame>
      <Tabs
        value={selectedTermId}
        onValueChange={onSelectTerm}
      >
        {/* Many terms scroll inside their row, never the page (360 px). */}
        <HorizontalOverflowViewport>
          <TabsList
            aria-label="Termín"
            className="w-max min-w-full"
          >
            {terms.map((term) => (
              <TabsTrigger
                key={term.id}
                value={term.id}
              >
                {term.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </HorizontalOverflowViewport>

        <TabsContent value={selectedTermId}>
          {isLoadFailed ? (
            <LoadError
              title="Vyhodnocení termínu se nepodařilo načíst"
              onRetry={onRetryLoad}
            />
          ) : isLoading ? (
            // The first load of the section: at least a screen tall, so the
            // page does not shrink under the term tabs.
            <LoadingBlock
              label="Načítání vyhodnocení termínu"
              className="mt-2"
            >
              <Skeleton className="h-svh w-full" />
            </LoadingBlock>
          ) : (
            <div
              className="mt-2 space-y-4"
              inert={isSwitching}
              aria-busy={isSwitching}
            >
              <ProposalToolbar
                dates={selectedTerm?.dates}
                status={status}
                mode={mode}
                evaluatedAt={evaluatedAt}
                suitable={suitable}
                onConfirmAll={canConfirm ? onConfirmAll : undefined}
                onRecalculate={onRecalculate}
              />

              {recalculateError ? (
                <FormError
                  title="Přepočet se nepodařilo spustit"
                  message={recalculateError}
                />
              ) : null}

              <EvaluationStatusAlert
                status={status}
                conflict={conflict}
                proposalIsCurrent={isProposalCurrent}
                capacity={capacity}
              />

              {confirmedResult ? (
                <Notice
                  tone="success"
                  title={confirmedResult}
                />
              ) : null}

              {people.length > 0 && isConfirmable(status) && suitable === 0 && !confirmedResult ? (
                <Notice
                  tone="warning"
                  title="Zatím není nikdo navržen k přijetí"
                />
              ) : null}

              <TermCapacitySummary
                term={capacity}
                proposalIsCurrent={isProposalCurrent === true}
              />

              {people.length === 0 ? (
                <EmptyState
                  icon={IconClipboardList}
                  title="V termínu nikdo nečeká na rozhodnutí ani na místo"
                />
              ) : (
                <TermOrder
                  termLabel={selectedTerm?.label}
                  attribute={attribute}
                  queues={queues}
                  people={people}
                  hasProposal={capacity.proposal !== undefined}
                  selectedQueue={selectedQueue}
                  onSelectQueue={onSelectQueue}
                  decisions={decisions}
                  renderName={renderName}
                />
              )}

              {children}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </TermEvaluationFrame>
  )
}
