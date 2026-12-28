import { type ReactNode } from "react"
import { IconCalendarX } from "@tabler/icons-react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { EmptyState } from "@/components/EmptyState"
import { readApiError } from "@/lib/apiError"
import { formatCalendarRange, formatPragueDateTime } from "@/lib/date"

import { termEvaluationQueryOptions } from "@/features/accommodation/api/evaluationQueryOptions"
import { BulkConfirmationDialog } from "@/features/accommodation/components/TermEvaluationSection/BulkConfirmationDialog"
import { useBulkConfirmation } from "@/features/accommodation/components/TermEvaluationSection/hooks/useBulkConfirmation"
import { usePersonDecisions } from "@/features/accommodation/components/TermEvaluationSection/hooks/usePersonDecisions"
import { useTermHistory } from "@/features/accommodation/components/TermEvaluationSection/hooks/useTermHistory"
import { PersonDecisionDialogs } from "@/features/accommodation/components/TermEvaluationSection/PersonDecisionDialogs"
import {
  TermEvaluation,
  type TermEvaluationProps,
} from "@/features/accommodation/components/TermEvaluationSection/TermEvaluation/TermEvaluation"
import { TermEvaluationFrame } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluationFrame"
import { TermHistory } from "@/features/accommodation/components/TermEvaluationSection/TermHistory"
import { useAttributeLabels } from "@/features/accommodation/hooks/useAttributeLabels"
import { useRecalculate } from "@/features/accommodation/hooks/useRecalculate"
import { type OrderPerson } from "@/features/accommodation/lib/evaluationTypes"
import {
  toCapacity,
  toConflict,
  toEvaluationTerm,
  toOrderPeople,
  toQueues,
} from "@/features/accommodation/lib/evaluationView"

type Term = { id: string; label: string; startDate: string; endDate: string }

export type TermEvaluationSectionProps = {
  organizationId: string
  eventId: string
  /** The event's terms, by start. */
  terms: Term[]
  termId: string
  /** "all", a queue id or "manual". */
  queue: string
  onSelect: (selection: { termId: string; queue: string }) => void
  /** The person's name as a link to the registration detail and back. */
  renderName: (person: OrderPerson) => ReactNode
}

const RECALCULATE_FAILED = "Zkuste to prosím znovu."

// Přihlášky → Vyhodnocení: the selected term's proposal, queues and order, run
// history and evidence, accommodation determinations, and participation
// decisions, including manual queue order. Reading never evaluates; creating or
// recalculating a proposal queues a run and the term is read again until the
// result is stored.
export function TermEvaluationSection({
  organizationId,
  eventId,
  terms,
  termId,
  queue,
  onSelect,
  renderName,
}: TermEvaluationSectionProps) {
  const labels = useAttributeLabels(organizationId, eventId)
  // Another term keeps the previous one on screen until its own data arrive, so
  // the page does not shrink and move the organizer.
  const evaluation = useQuery({
    ...termEvaluationQueryOptions(organizationId, eventId, termId),
    enabled: termId !== "",
    placeholderData: keepPreviousData,
  })
  const data = evaluation.data
  const termName = data
    ? `${data.term.label}, ${formatCalendarRange(data.term.startDate, data.term.endDate)}`
    : ""
  const history = useTermHistory(organizationId, eventId, termId, data)
  const recalculate = useRecalculate(organizationId, eventId, termId)
  const bulk = useBulkConfirmation(organizationId, eventId, termId, data)
  const person = usePersonDecisions(data, termId, termName)

  if (terms.length === 0) {
    return (
      <TermEvaluationFrame>
        <EmptyState
          icon={IconCalendarX}
          title="Akce zatím nemá žádný termín"
        />
      </TermEvaluationFrame>
    )
  }

  const common = {
    terms: terms.map(toEvaluationTerm),
    selectedTermId: termId,
    onSelectTerm: (next: string) => {
      bulk.clearConfirmedResult()
      onSelect({ termId: next, queue: "all" })
    },
    selectedQueue: queue,
    onSelectQueue: (next: string) => onSelect({ termId, queue: next }),
  }

  // Nothing of the term is known yet: only its tabs, so another term can be picked.
  const unknownTerm = {
    ...common,
    mode: "automatic",
    status: "none",
    attribute: null,
    capacity: {
      confirmed: 0,
      pending: 0,
      waitlisted: 0,
      hasRooms: false,
      baseBeds: 0,
      extraBeds: 0,
    },
    queues: [],
    people: [],
  } satisfies TermEvaluationProps

  if (evaluation.isPending) {
    return (
      <TermEvaluation
        {...unknownTerm}
        isLoading
      />
    )
  }

  // A failed poll keeps what was shown; only a term never loaded is an error.
  if (evaluation.isError && !data) {
    return (
      <TermEvaluation
        {...unknownTerm}
        isLoadFailed
        onRetryLoad={() => void evaluation.refetch()}
      />
    )
  }

  if (!data) return null
  // A queue the term no longer has (an old link) shows the whole term.
  const queueIds = new Set([
    "all",
    ...data.queues.map((q) => q.value ?? "everyone"),
    ...(data.manualCount > 0 ? ["manual"] : []),
  ])

  return (
    <>
      <TermEvaluation
        {...common}
        // The shown term stays inert until all of its data belong to the
        // selected term, so no action or history entry of the previous term is
        // offered.
        isSwitching={evaluation.isPlaceholderData || history.isPlaceholder}
        mode={data.mode}
        // While the request is on its way the term already reads as running.
        status={recalculate.isPending ? "running" : data.status}
        evaluatedAt={
          data.proposalRun ? formatPragueDateTime(data.proposalRun.finishedAt) : undefined
        }
        proposalIsCurrent={data.proposalRun?.isCurrent}
        conflict={toConflict(data, labels)}
        attribute={data.hardAttribute ? labels.attribute(data.hardAttribute.attribute) : null}
        capacity={toCapacity(data)}
        queues={toQueues(data, labels)}
        people={toOrderPeople(data, labels)}
        onRecalculate={() => recalculate.mutate()}
        recalculateError={
          recalculate.isError
            ? (readApiError(recalculate.error).message ?? RECALCULATE_FAILED)
            : undefined
        }
        renderName={renderName}
        selectedQueue={queueIds.has(queue) ? queue : "all"}
        confirmedResult={bulk.confirmedResult}
        onConfirmAll={bulk.onConfirmAll}
        decisions={person.decisions}
      >
        <TermHistory
          organizationId={organizationId}
          eventId={eventId}
          termLabel={terms.find((term) => term.id === termId)?.label ?? data.term.label}
          attribute={data.hardAttribute?.attribute ?? null}
          labels={labels}
          history={history}
        />
      </TermEvaluation>
      <BulkConfirmationDialog
        term={termName}
        {...bulk.dialog}
      />
      <PersonDecisionDialogs
        organizationId={organizationId}
        eventId={eventId}
        term={data}
        dialogs={person.dialogs}
      />
    </>
  )
}
