import type { ReactNode } from "react"

import { ParticipationBadge } from "@/components/ParticipationBadge"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { PersonDecisionMenu } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluation/PersonDecisionMenu"
import {
  hasDecisions,
  type OrderPerson,
  type PersonDecisions,
} from "@/features/accommodation/lib/evaluationTypes"
import { reasonText, RESULT_BADGE } from "@/features/accommodation/lib/proposal"

export type TermOrderTableProps = {
  people: OrderPerson[]
  attribute: string | null
  hasProposal: boolean
  decisions: PersonDecisions
  renderName?: (person: OrderPerson) => ReactNode
}

// On a narrow card the state moves under the name instead of its own column, so
// the row keeps its actions in view without scrolling sideways.
export function TermOrderTable({
  people,
  attribute,
  hasProposal,
  decisions,
  renderName,
}: TermOrderTableProps) {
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
                  <PersonDecisionMenu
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
