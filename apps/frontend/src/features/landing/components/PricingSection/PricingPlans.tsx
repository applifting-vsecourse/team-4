import { PlanCard } from "@/features/landing/components/PricingSection/PlanCard"
import { PRICING_PLANS } from "@/features/landing/lib/pricing"

/** The four plans side by side. */
export function PricingPlans() {
  return (
    <ul className="grid gap-4 pt-3 sm:grid-cols-2 lg:grid-cols-4">
      {PRICING_PLANS.map((plan) => (
        <li
          key={plan.id}
          className="flex"
        >
          <PlanCard plan={plan} />
        </li>
      ))}
    </ul>
  )
}
