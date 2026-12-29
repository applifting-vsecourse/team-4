import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { PageSection } from "@/components/PageSection"
import { formatPragueDateTime } from "@/lib/date"

import type { Entitlement } from "@/features/plans/api/planSchemas"
import { PLAN_NAMES } from "@/features/plans/lib/plans"

type CurrentPlanSectionProps = {
  plan: Entitlement
  /** The end of the paid time, renewals included. */
  paidUntil: string | null
}

export function CurrentPlanSection({ plan, paidUntil }: CurrentPlanSectionProps) {
  return (
    <PageSection title="Současný tarif">
      <DefinitionList layout="grid">
        <DefinitionRow label="Tarif">
          {plan.subscription ? PLAN_NAMES[plan.subscription.plan] : "Free"}
        </DefinitionRow>
        {plan.subscription ? (
          <DefinitionRow label="Platí do">
            {formatPragueDateTime(paidUntil ?? plan.subscription.endsAt)}
          </DefinitionRow>
        ) : null}
      </DefinitionList>
    </PageSection>
  )
}
