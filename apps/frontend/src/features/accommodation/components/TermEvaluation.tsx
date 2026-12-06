import type { ReactNode } from "react"
import { IconClipboardList, IconDots, IconRefresh } from "@tabler/icons-react"

import { ActionTooltip } from "@/components/ActionTooltip"
import { EmptyState } from "@/components/EmptyState"
import { FormError } from "@/components/FormError"
import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Notice } from "@/components/Notice"
import { ParticipationBadge } from "@/components/ParticipationBadge"
import { PendingButton } from "@/components/PendingButton"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import {
  TermCapacitySummary,
  type TermCapacity,
} from "@/features/accommodation/components/TermCapacitySummary"
import { TermQueues, type TermQueue } from "@/features/accommodation/components/TermQueues"
import {
  isConfirmable,
  reasonText,
  RESULT_BADGE,
  STATUS_BADGE,
  type EvaluationStatus,
  type ParticipationState,
  type ProposalResult,
  type ReasonCode,
} from "@/features/accommodation/lib/proposal"

export type EvaluationTerm = {
  id: string
  label: string
  /** Already formatted, e.g. "4.–11. 7. 2027". */
  dates: string
}

/** One unconfirmed person in the term order (spec v4 §1, §6). */
export type OrderPerson = {
  id: string
  /** Position in the order of the whole term, 1 = highest priority. */
  position: number
  name: string
  /** Already formatted, e.g. "12. 3. 2027 18:41". */
  queuedAt: string
  /** The participant's own answer to the hard attribute, e.g. "Nechci uvést". */
  answer: string
  /** The organizer's determination of the effective value (spec v4 §4), e.g. "Žena". */
  determinedAs?: string
  /** The queue of the effective value; null when it needs a manual determination. */
  queueId: string | null
  state: ParticipationState
  /** Missing without a valid proposal (conflict, never evaluated). */
  result?: ProposalResult
  reason?: ReasonCode
  /** An organizer moved the person in the order (F39-1). */
  isMovedByHand?: boolean
}

export type EvaluationConflict = {
  /** The violated hard constraint, already worded. */
  constraint: string
  /** The confirmed participants the constraint concerns. */
  confirmed: string[]
}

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
   * its height, but it cannot be acted on until the new term arrives (S4-01).
   */
  isSwitching?: boolean
  /** Below the order: the history of the term (F39-1). */
  children?: ReactNode
  onSelectTerm?: (termId: string) => void
  /** With it the queue tabs follow `selectedQueue`, e.g. kept in the URL. */
  onSelectQueue?: (queue: string) => void
  onRecalculate?: () => void
  /** Creating or recalculating the proposal was refused; the shown data stay. */
  recalculateError?: string
  onRetryLoad?: () => void
  /** The bulk confirmation (F14-1); without it the button is not offered. */
  onConfirmAll?: () => void
  /** The decisions per person; a missing one is not offered. */
  decisions?: PersonDecisions
  /** The person's name, e.g. as a link to the registration detail. */
  renderName?: (person: OrderPerson) => ReactNode
}

/** What the organizer may do with one person of the order. */
export type PersonDecisions = {
  /** F14-1. */
  onConfirm?: (person: OrderPerson) => void
  onWaitlist?: (person: OrderPerson) => void
  /** Spec v4 §4; offered to someone needing or having a determination. */
  onDetermine?: (person: OrderPerson) => void
  /** F39-1. */
  onMove?: (person: OrderPerson) => void
  /** Whether the person can be placed next to someone of the queue; all can without it. */
  canMove?: (person: OrderPerson) => boolean
}

const hasDecisions = ({ onConfirm, onWaitlist, onDetermine, onMove }: PersonDecisions): boolean =>
  [onConfirm, onWaitlist, onDetermine, onMove].some(Boolean)

function persons(count: number) {
  if (count === 1) return "1 osoba"
  if (count >= 2 && count <= 4) return `${count} osoby`
  return `${count} osob`
}

function DecisionMenu({ person, decisions }: { person: OrderPerson; decisions: PersonDecisions }) {
  const canDetermine =
    person.result === "manual" || person.queueId === null || person.determinedAs !== undefined
  const canDecide =
    decisions.onConfirm !== undefined ||
    (person.state === "pending" && decisions.onWaitlist !== undefined)
  const determine = canDetermine ? decisions.onDetermine : undefined
  const move =
    person.queueId && (decisions.canMove?.(person) ?? true) ? decisions.onMove : undefined
  if (!canDecide && !determine && !move) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <ActionTooltip label="Akce účastníka">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Akce: ${person.name}`}
          >
            <IconDots />
          </Button>
        </ActionTooltip>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {decisions.onConfirm ? (
          <DropdownMenuItem onSelect={() => decisions.onConfirm?.(person)}>
            Potvrdit účast
          </DropdownMenuItem>
        ) : null}
        {person.state === "pending" && decisions.onWaitlist ? (
          <DropdownMenuItem onSelect={() => decisions.onWaitlist?.(person)}>
            Zařadit mezi náhradníky
          </DropdownMenuItem>
        ) : null}
        {canDecide && (determine || move) ? <DropdownMenuSeparator /> : null}
        {determine ? (
          <DropdownMenuItem onSelect={() => determine(person)}>
            {person.determinedAs ? "Změnit určení ubytování" : "Určit ubytování"}
          </DropdownMenuItem>
        ) : null}
        {move ? (
          <DropdownMenuItem onSelect={() => move(person)}>Změnit pořadí</DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// On a narrow card the state moves under the name instead of its own column, so
// the row keeps its actions in view without scrolling sideways.
type OrderTableProps = {
  people: OrderPerson[]
  attribute: string | null
  hasProposal: boolean
  decisions: PersonDecisions
  renderName?: (person: OrderPerson) => ReactNode
}

function OrderTable({ people, attribute, hasProposal, decisions, renderName }: OrderTableProps) {
  const hasActions = hasDecisions(decisions)
  return (
    <div className="@container">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-0 text-right">Pořadí</TableHead>
            <TableHead>Účastník</TableHead>
            {attribute ? <TableHead>{attribute}</TableHead> : null}
            <TableHead className="hidden @2xl:table-cell">Stav</TableHead>
            {hasProposal ? <TableHead>Návrh</TableHead> : null}
            {hasActions ? (
              <TableHead>
                <span className="sr-only">Akce</span>
              </TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {people.map((person) => (
            <TableRow key={person.id}>
              <TableCell className="text-right">{person.position}.</TableCell>
              <TableCell className="whitespace-normal">
                <div className="flex flex-wrap items-center gap-2">
                  <span>{renderName ? renderName(person) : person.name}</span>
                  {person.isMovedByHand ? <Badge variant="outline">Přesunuto ručně</Badge> : null}
                </div>
                <p className="text-muted-foreground">
                  Zařazeno <span className="whitespace-nowrap">{person.queuedAt}</span>
                </p>
                <div className="mt-1 @2xl:hidden">
                  <ParticipationBadge status={person.state} />
                </div>
              </TableCell>
              {attribute ? (
                <TableCell className="whitespace-normal">
                  <p>{person.answer}</p>
                  {person.determinedAs ? (
                    <p className="text-muted-foreground">Určeno: {person.determinedAs}</p>
                  ) : null}
                </TableCell>
              ) : null}
              <TableCell className="hidden @2xl:table-cell">
                <ParticipationBadge status={person.state} />
              </TableCell>
              {hasProposal ? (
                <TableCell className="whitespace-normal">
                  {person.result ? (
                    <>
                      <Badge variant={RESULT_BADGE[person.result].variant}>
                        {RESULT_BADGE[person.result].label}
                      </Badge>
                      {person.reason ? (
                        <p className="mt-1 text-muted-foreground">
                          {reasonText(person.reason, attribute ?? "")}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    "—"
                  )}
                </TableCell>
              ) : null}
              {hasActions ? (
                <TableCell className="text-right">
                  <DecisionMenu
                    person={person}
                    decisions={decisions}
                  />
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function StatusAlert({
  status,
  conflict,
  proposalIsCurrent: isProposalCurrent,
  capacity,
}: Pick<TermEvaluationProps, "status" | "conflict" | "proposalIsCurrent" | "capacity">) {
  switch (status) {
    case "stale":
      return (
        <Notice
          tone="warning"
          title="Neaktuální návrh"
        >
          Podklady se od výpočtu změnily. Návrh nelze hromadně potvrdit, dokud se nepřepočítá.
        </Notice>
      )
    case "failed":
    case "timeout":
      return (
        <LoadError
          title={status === "failed" ? "Výpočet se nezdařil" : "Výpočet nedoběhl v časovém limitu"}
          description={
            capacity.proposal && isProposalCurrent === false
              ? "Zobrazený návrh je neaktuální."
              : undefined
          }
        />
      )
    case "running":
      return capacity.proposal && isProposalCurrent === false ? (
        <Notice
          tone="warning"
          title="Neaktuální návrh"
        >
          Podklady se od výpočtu změnily.
        </Notice>
      ) : null
    case "infeasible":
      return (
        <Notice
          tone="warning"
          title="Potvrzení účastníci se nevejdou do dostupných pokojů"
        >
          <p>{conflict?.constraint}</p>
          <p>Dotčení potvrzení: {conflict?.confirmed.join(", ")}</p>
        </Notice>
      )
    case "none":
      return (
        <Notice
          tone="info"
          title="Návrh zatím není vytvořen"
        >
          Návrh doporučí, koho přijmout podle kapacity a pravidel. Účast potvrdíte vy.
        </Notice>
      )
    default:
      return null
  }
}

// Správa akce → Přihlášky → Vyhodnocení → vybraný termín (F13-1, F14-1, F16-1,
// F17-1, F39-1): the proposal of one term with its status, the bulk
// confirmation, capacity, the queues and the whole term order with the
// decisions per person. Design only: every value is passed in.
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
  const manual = people.filter((person) => person.queueId === null)
  const canConfirm = isConfirmable(status) && suitable > 0
  const isRunning = status === "running"
  const badge = STATUS_BADGE[status]
  const hasProposal = capacity.proposal !== undefined
  const everyoneQueue = queues.length === 1 && queues[0]?.id === "everyone" ? queues[0] : undefined
  const canShowBulkConfirmation = canConfirm && onConfirmAll !== undefined
  const recalculateLabel = isRunning
    ? evaluatedAt
      ? "Přepočítává se…"
      : "Vytváří se návrh…"
    : status === "none"
      ? "Vytvořit návrh"
      : "Přepočítat"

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
            // page does not shrink under the term tabs (S4-01).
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
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{selectedTerm?.dates}</p>
                    {status === "current" ? (
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    ) : null}
                  </div>
                  {status === "current" && evaluatedAt ? (
                    <p className="text-sm text-muted-foreground">
                      Návrh z {evaluatedAt} · Aktualizuje se{" "}
                      {mode === "automatic" ? "automaticky" : "ručně"}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {canShowBulkConfirmation ? (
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

              {recalculateError ? (
                <FormError
                  title="Přepočet se nepodařilo spustit"
                  message={recalculateError}
                />
              ) : null}

              <StatusAlert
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
                <>
                  {!everyoneQueue ? (
                    <section
                      aria-labelledby="term-queues-heading"
                      className="space-y-3"
                    >
                      <h2
                        id="term-queues-heading"
                        className="text-h4"
                      >
                        Fronty
                      </h2>
                      <TermQueues
                        queues={queues}
                        manualCount={manual.length}
                        hasProposal={hasProposal}
                      />
                    </section>
                  ) : null}

                  <section
                    aria-labelledby="term-order-heading"
                    className="space-y-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                      <h2
                        id="term-order-heading"
                        className="text-h4"
                      >
                        Pořadí
                      </h2>
                      {everyoneQueue ? (
                        <p className="text-sm text-muted-foreground">
                          {everyoneQueue.label} · Čekají {everyoneQueue.pending} · Náhradníci{" "}
                          {everyoneQueue.waitlisted}
                          {manual.length > 0 ? ` · Ruční určení ${manual.length}` : ""}
                          {hasProposal &&
                          everyoneQueue.suitable !== undefined &&
                          everyoneQueue.unsuitable !== undefined
                            ? ` · Navržení k přijetí ${everyoneQueue.suitable} · Neubytovatelní ${everyoneQueue.unsuitable}`
                            : ""}
                        </p>
                      ) : null}
                    </div>
                    {attribute || manual.length > 0 ? (
                      <Tabs
                        {...(onSelectQueue
                          ? { value: selectedQueue, onValueChange: onSelectQueue }
                          : { defaultValue: selectedQueue })}
                      >
                        <HorizontalOverflowViewport>
                          <TabsList
                            aria-label="Fronta"
                            className="w-max min-w-full"
                          >
                            <TabsTrigger value="all">Celý termín ({people.length})</TabsTrigger>
                            {attribute
                              ? queues.map((queue) => (
                                  <TabsTrigger
                                    key={queue.id}
                                    value={queue.id}
                                  >
                                    {queue.label} ({queue.pending + queue.waitlisted})
                                  </TabsTrigger>
                                ))
                              : null}
                            {manual.length > 0 ? (
                              <TabsTrigger value="manual">
                                Ruční určení ({manual.length})
                              </TabsTrigger>
                            ) : null}
                          </TabsList>
                        </HorizontalOverflowViewport>
                        <TabsContent value="all">
                          <OrderTable
                            people={people}
                            attribute={attribute}
                            hasProposal={hasProposal}
                            decisions={decisions}
                            renderName={renderName}
                          />
                        </TabsContent>
                        {queues.map((queue) => {
                          const inQueue = people.filter((person) => person.queueId === queue.id)
                          return (
                            <TabsContent
                              key={queue.id}
                              value={queue.id}
                            >
                              <div className="space-y-2">
                                <p className="text-sm text-muted-foreground">
                                  {selectedTerm?.label} · fronta {queue.label} ·{" "}
                                  {persons(inQueue.length)}
                                </p>
                                <OrderTable
                                  people={inQueue}
                                  attribute={attribute}
                                  hasProposal={hasProposal}
                                  decisions={decisions}
                                  renderName={renderName}
                                />
                              </div>
                            </TabsContent>
                          )
                        })}
                        <TabsContent value="manual">
                          <OrderTable
                            people={manual}
                            attribute={attribute}
                            hasProposal={hasProposal}
                            decisions={decisions}
                            renderName={renderName}
                          />
                        </TabsContent>
                      </Tabs>
                    ) : (
                      <OrderTable
                        people={people}
                        attribute={attribute}
                        hasProposal={hasProposal}
                        decisions={decisions}
                        renderName={renderName}
                      />
                    )}
                  </section>
                </>
              )}

              {children}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </TermEvaluationFrame>
  )
}

/** A named region without a repeated "Vyhodnocení termínu" heading. */
export function TermEvaluationFrame({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="Vyhodnocení"
      className="space-y-4"
    >
      {children}
    </section>
  )
}
