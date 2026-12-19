import { PlanCard } from "@/features/landing/components/PricingSection/PlanCard"
import { EVENT_PLAN, ORGANIZATION_PLANS } from "@/features/landing/lib/pricing"

/** The four plans side by side, each with its final price, unit and who pays it. */
export function PricingPlans() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[...ORGANIZATION_PLANS, EVENT_PLAN].map((plan) => (
        <li
          key={plan.id}
          className="flex *:w-full"
        >
          <PlanCard plan={plan} />
        </li>
      ))}
    </ul>
  )
}
