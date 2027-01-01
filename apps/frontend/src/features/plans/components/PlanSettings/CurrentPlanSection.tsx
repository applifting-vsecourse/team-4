import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { Card, CardContent } from "@/components/ui/card"
import { CollapsibleSection } from "@/components/ui/collapsible-section"
import { formatPragueDateTime } from "@/lib/date"

import type {
  Entitlement,
  PurchaseOption,
  SubscriptionPeriod,
} from "@/features/plans/api/planSchemas"
import { PurchaseSummaryDialog } from "@/features/plans/components/PlanSettings/PurchaseSummaryDialog"
import type { PlanReturn } from "@/features/plans/lib/planReturn"
import { PLAN_NAMES } from "@/features/plans/lib/plans"

type CurrentPlanSectionProps = {
  organizationId: string
  organizationName: string
  plan: Entitlement
  /** The end of the paid time, renewals included. */
  paidUntil: string | null
  /** The other plan that follows the paid time, until it starts. */
  scheduledChange: SubscriptionPeriod | null
  /** The renewal of the running plan, the card's action. */
  renewal: PurchaseOption | null
  from: PlanReturn
}

export function CurrentPlanSection({
  organizationId,
  organizationName,
  plan,
  paidUntil,
  scheduledChange,
  renewal,
  from,
}: CurrentPlanSectionProps) {
  return (
    <CollapsibleSection
      headingId="current-plan-heading"
      title="Současný tarif"
      alwaysOpen
    >
      <Card>
        <CardContent>
          <div className="space-y-4">
            <DefinitionList layout="grid">
              <DefinitionRow label="Tarif">
                {plan.subscription ? PLAN_NAMES[plan.subscription.plan] : "Free"}
              </DefinitionRow>
              {plan.subscription ? (
                <DefinitionRow label="Platí do">
                  {formatPragueDateTime(
                    scheduledChange?.startsAt ?? paidUntil ?? plan.subscription.endsAt,
                  )}
                </DefinitionRow>
              ) : null}
              {scheduledChange ? (
                <>
                  <DefinitionRow label="Naplánovaný tarif">
                    {PLAN_NAMES[scheduledChange.plan]}
                  </DefinitionRow>
                  <DefinitionRow label="Začíná">
                    {formatPragueDateTime(scheduledChange.startsAt)}
                  </DefinitionRow>
                </>
              ) : null}
              {renewal ? (
                <DefinitionRow label="Po obnovení platí do">
                  {formatPragueDateTime(renewal.endsAt)}
                </DefinitionRow>
              ) : null}
            </DefinitionList>
            {scheduledChange ? (
              <p className="text-sm text-muted-foreground">
                Do začátku naplánovaného tarifu nelze předplatné obnovit ani změnit.
              </p>
            ) : null}
            {renewal ? (
              <div className="flex justify-end">
                <PurchaseSummaryDialog
                  organizationId={organizationId}
                  organizationName={organizationName}
                  option={renewal}
                  from={from}
                />
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </CollapsibleSection>
  )
}
