import { useSuspenseQuery } from "@tanstack/react-query"

import { PageSection } from "@/components/PageSection"

import {
  organizationPlanQueryOptions,
  purchaseOptionsQueryOptions,
} from "@/features/plans/api/planQueryOptions"
import { CurrentPlanSection } from "@/features/plans/components/PlanSettings/CurrentPlanSection"
import { PurchaseOptionCard } from "@/features/plans/components/PlanSettings/PurchaseOptionCard"
import type { PlanReturn } from "@/features/plans/lib/planReturn"

type PlanSettingsProps = {
  organizationId: string
  organizationName: string
  from: PlanReturn
}

/** Tarif a platby: the organization's plan and the plans to activate or renew. */
export function PlanSettings({ organizationId, organizationName, from }: PlanSettingsProps) {
  const { data: plan } = useSuspenseQuery(organizationPlanQueryOptions(organizationId))
  const { data: purchase } = useSuspenseQuery(purchaseOptionsQueryOptions(organizationId))
  const isPremium = plan.subscription !== null

  return (
    <div className="space-y-8">
      <CurrentPlanSection
        plan={plan}
        paidUntil={purchase.paidUntil}
      />
      {purchase.options.length > 0 ? (
        <PageSection title={isPremium ? "Obnovení předplatného" : "Předplatné Premium"}>
          <div className="grid gap-4 md:grid-cols-2">
            {purchase.options.map((option) => (
              <PurchaseOptionCard
                key={option.plan}
                organizationId={organizationId}
                organizationName={organizationName}
                option={option}
                from={from}
              />
            ))}
          </div>
        </PageSection>
      ) : null}
    </div>
  )
}
