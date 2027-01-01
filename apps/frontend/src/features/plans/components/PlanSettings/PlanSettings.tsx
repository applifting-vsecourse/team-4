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
 * Tarif a platby: the organization's plan with its renewal and the change to
 * the other plan, or in Free its use of the Free limits and the plans to
 * activate.
 */
export function PlanSettings({ organizationId, organizationName, from }: PlanSettingsProps) {
  const { data: plan } = useSuspenseQuery(organizationPlanQueryOptions(organizationId))
  const { data: purchase } = useSuspenseQuery(purchaseOptionsQueryOptions(organizationId))
  const renewal = purchase.options.find((option) => option.kind === "renewal") ?? null
  // Activations in Free, the change to the other plan while one runs.
  const others = purchase.options.filter((option) => option.kind !== "renewal")

  return (
    <div className="space-y-8">
      <CurrentPlanSection
        organizationId={organizationId}
        organizationName={organizationName}
        plan={plan}
        paidUntil={purchase.paidUntil}
        scheduledChange={purchase.scheduledChange}
        renewal={renewal}
        from={from}
      />
      {plan.limits ? (
        <FreeUsageSection
          limits={plan.limits}
          usage={plan.usage}
        />
      ) : null}
      {others.length > 0 ? (
        <CollapsibleSection
          headingId="premium-plans-heading"
          title={plan.subscription ? "Změna předplatného" : "Předplatné Premium"}
          alwaysOpen
        >
          <div className="grid gap-4 md:grid-cols-2">
            {others.map((option) => (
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
