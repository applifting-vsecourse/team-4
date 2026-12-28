import type { ReactNode } from "react"

import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { TermOrderTable } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluation/TermOrderTable"
import { TermQueues } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluation/TermQueues"
import {
  type OrderPerson,
  type PersonDecisions,
  type TermQueue,
} from "@/features/accommodation/lib/evaluationTypes"

type TermOrderProps = {
  termLabel?: string
  attribute: string | null
  queues: TermQueue[]
  people: OrderPerson[]
  hasProposal: boolean
  /** The queue shown in the order: "all", a queue id or "manual". */
  selectedQueue: string
  /** With it the queue tabs follow `selectedQueue`, e.g. kept in the URL. */
  onSelectQueue?: (queue: string) => void
  decisions: PersonDecisions
  renderName?: (person: OrderPerson) => ReactNode
}

function persons(count: number) {
  if (count === 1) return "1 osoba"
  if (count >= 2 && count <= 4) return `${count} osoby`
  return `${count} osob`
}

/** The queues of the term and its whole order, by queue, with the decisions per person. */
export function TermOrder({
  termLabel,
  attribute,
  queues,
  people,
  hasProposal,
  selectedQueue,
  onSelectQueue,
  decisions,
  renderName,
}: TermOrderProps) {
  const manual = people.filter((person) => person.queueId === null)
  const everyoneQueue = queues.length === 1 && queues[0]?.id === "everyone" ? queues[0] : undefined
  const table = (shown: OrderPerson[]) => (
    <TermOrderTable
      people={shown}
      attribute={attribute}
      hasProposal={hasProposal}
      decisions={decisions}
      renderName={renderName}
    />
  )

  return (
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
                  <TabsTrigger value="manual">Ruční určení ({manual.length})</TabsTrigger>
                ) : null}
              </TabsList>
            </HorizontalOverflowViewport>
            <TabsContent value="all">{table(people)}</TabsContent>
            {queues.map((queue) => {
              const inQueue = people.filter((person) => person.queueId === queue.id)
              return (
                <TabsContent
                  key={queue.id}
                  value={queue.id}
                >
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      {termLabel} · fronta {queue.label} · {persons(inQueue.length)}
                    </p>
                    {table(inQueue)}
                  </div>
                </TabsContent>
              )
            })}
            <TabsContent value="manual">{table(manual)}</TabsContent>
          </Tabs>
        ) : (
          table(people)
        )}
      </section>
    </>
  )
}
