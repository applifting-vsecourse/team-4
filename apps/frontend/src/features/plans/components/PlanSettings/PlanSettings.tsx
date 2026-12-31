import { useSuspenseQuery } from "@tanstack/react-query"

import { CollapsibleSection } from "@/components/ui/collapsible-section"

import {
  organizationPlanQueryOptions,
  purchaseOptionsQueryOptions,
} from "@/features/plans/api/planQueryOptions"
import { CurrentPlanSection } from "@/features/plans/components/PlanSettings/CurrentPlanSection"
import { FreeUsageSection } from "@/features/plans/components/PlanSettings/FreeUsageSection"
import { PurchaseOptionCard } from "@/features/plans/components/PlanSettings/PurchaseOptionCard"
import type { PlanReturn } from "@/features/plans/lib/planReturn"

type PlanSettingsProps = {
  organizationId: string
  organizationName: string
  from: PlanReturn
}

/**
 * Tarif a platby: the organization's plan with its renewal, or in Free its
 * use of the Free limits and the plans to activate.
 */
export function PlanSettings({ organizationId, organizationName, from }: PlanSettingsProps) {
  const { data: plan } = useSuspenseQuery(organizationPlanQueryOptions(organizationId))
  const { data: purchase } = useSuspenseQuery(purchaseOptionsQueryOptions(organizationId))
  const renewal = purchase.options.find((option) => option.kind === "renewal") ?? null
  const activations = purchase.options.filter((option) => option.kind === "activation")

  return (
    <div className="space-y-8">
      <CurrentPlanSection
        organizationId={organizationId}
        organizationName={organizationName}
        plan={plan}
        paidUntil={purchase.paidUntil}
        renewal={renewal}
        from={from}
      />
      {plan.limits ? (
        <FreeUsageSection
          limits={plan.limits}
          usage={plan.usage}
        />
      ) : null}
      {activations.length > 0 ? (
        <CollapsibleSection
          headingId="premium-plans-heading"
          title="Předplatné Premium"
          alwaysOpen
        >
          <div className="grid gap-4 md:grid-cols-2">
            {activations.map((option) => (
              <PurchaseOptionCard
                key={option.plan}
                organizationId={organizationId}
                organizationName={organizationName}
                option={option}
                from={from}
              />
            ))}
          </div>
        </CollapsibleSection>
      ) : null}
    </div>
  )
}
