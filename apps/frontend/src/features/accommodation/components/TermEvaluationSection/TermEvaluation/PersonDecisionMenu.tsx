import { IconDots } from "@tabler/icons-react"

import { ActionTooltip } from "@/components/ActionTooltip"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import {
  type OrderPerson,
  type PersonDecisions,
} from "@/features/accommodation/lib/evaluationTypes"

export function PersonDecisionMenu({
  person,
  decisions,
}: {
  person: OrderPerson
  decisions: PersonDecisions
}) {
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
