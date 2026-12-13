import { IconAlertTriangle, IconCircleCheck } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { type EventDetail } from "@/features/events/api/eventSchemas"
import { type Condition } from "@/features/events/components/PublicEventAccessSection/lib/openingConditions"
import { TermDialog } from "@/features/events/components/TermsSection/TermDialog"

type ConditionRowProps = {
  condition: Condition
  isMissing: boolean
  organizationId: string
  event: EventDetail
  onTermAdded?: () => void
}

export function ConditionRow({
  condition,
  isMissing,
  organizationId,
  event,
  onTermAdded,
}: ConditionRowProps) {
  return (
    <li className="flex min-h-9 items-center gap-2 text-sm">
      {isMissing ? (
        <IconAlertTriangle
          aria-hidden
          className="size-4 shrink-0 text-warning"
        />
      ) : (
        <IconCircleCheck
          aria-hidden
          className="size-4 shrink-0 text-success"
        />
      )}
      <span>
        {condition.label}
        <span className="sr-only">{isMissing ? " – chybí" : " – splněno"}</span>
      </span>
      {isMissing && condition.fixIn === "terms" ? (
        <TermDialog
          organizationId={organizationId}
          eventId={event.id}
          allTerms={event.terms}
          onSaved={onTermAdded}
          trigger={
            <Button
              variant="link"
              size="sm"
              className="ml-auto"
            >
              Přidat termín
            </Button>
          }
        />
      ) : isMissing ? (
        <Button
          asChild
          variant="link"
          size="sm"
          className="ml-auto"
        >
          {condition.fixIn === "edit" ? (
            <Link
              to={ROUTES.editEvent}
              params={{ organizationId, eventId: event.id }}
            >
              Doplnit
            </Link>
          ) : (
            <Link
              to={ROUTES.eventSettings}
              params={{ organizationId, eventId: event.id }}
              hash="payments-heading"
            >
              Doplnit
            </Link>
          )}
        </Button>
      ) : null}
    </li>
  )
}
