import { type EventDetail } from "@/features/events/api/eventSchemas"
import { ConditionRow } from "@/features/events/components/PublicEventAccessSection/ConditionRow"
import {
  CONDITIONS,
  freeCondition,
} from "@/features/events/components/PublicEventAccessSection/lib/openingConditions"

export type OpeningConditionsProps = {
  organizationId: string
  event: EventDetail
  shouldShowOnlyMissing?: boolean
  onTermAdded?: () => void
}

export function OpeningConditions({
  organizationId,
  event,
  shouldShowOnlyMissing = false,
  onTermAdded,
}: OpeningConditionsProps) {
  const isFree = event.terms.length > 0 && event.terms.every((term) => term.priceMinor === 0)
  const conditions = shouldShowOnlyMissing
    ? CONDITIONS.filter(({ blocker }) => event.openingBlockers.includes(blocker))
    : CONDITIONS

  return (
    <div>
      {!shouldShowOnlyMissing ? (
        <h3 className="mb-2 text-sm font-medium">Podmínky otevření</h3>
      ) : null}
      <ul className="space-y-1">
        {conditions.map((condition) => (
          <ConditionRow
            key={condition.blocker}
            condition={isFree ? freeCondition(condition) : condition}
            isMissing={event.openingBlockers.includes(condition.blocker)}
            organizationId={organizationId}
            event={event}
            onTermAdded={onTermAdded}
          />
        ))}
      </ul>
    </div>
  )
}
