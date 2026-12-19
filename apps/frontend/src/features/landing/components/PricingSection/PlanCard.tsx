import { Card, CardContent } from "@/components/ui/card"

import type { PricingPlan } from "@/features/landing/lib/pricing"

/** One plan: its name, final price with unit, who pays and a short note. */
export function PlanCard({ plan }: { plan: PricingPlan }) {
  return (
    <Card>
      <CardContent>
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">{plan.name}</h3>
          <p className="flex flex-wrap items-baseline gap-x-2 text-h2">
            {plan.price}{" "}
            {plan.unit ? <span className="text-base font-medium">{plan.unit}</span> : null}
          </p>
          <p className="font-medium">{plan.scope}</p>
          {plan.conversion ? (
            <>
              <hr className="border-border" />
              <p className="text-sm text-primary">To je jen {plan.conversion}</p>
            </>
          ) : null}
          {plan.details.map((detail) => (
            <p
              key={detail}
              className="text-sm text-muted-foreground"
            >
              {detail}
            </p>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
