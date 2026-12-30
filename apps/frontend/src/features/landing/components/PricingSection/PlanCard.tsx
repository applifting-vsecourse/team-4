import { cn } from "@/lib/utils"

import type { PricingPlan } from "@/features/landing/lib/pricing"

/** One plan, read at a glance: its name, the price it is chosen by and a line or two. */
export function PlanCard({ plan }: { plan: PricingPlan }) {
  const { id, name, price, unit, lines, isHighlighted, badge } = plan

  return (
    <article
      aria-labelledby={`plan-${id}`}
      className={cn(
        "relative flex w-full flex-col gap-6 rounded-3xl p-6 md:p-8",
        isHighlighted
          ? "bg-primary text-primary-foreground"
          : "border border-border bg-card text-card-foreground",
      )}
    >
      {badge ? (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-foreground px-3 py-1 text-xs font-medium whitespace-nowrap text-background dark:bg-success-subtle dark:text-success">
          {badge}
        </span>
      ) : null}
      <h3
        id={`plan-${id}`}
        className="text-sm font-medium"
      >
        {name}
      </h3>
      <p>
        <span className="block text-h1">{price}</span>{" "}
        {unit ? <span className="block text-base font-medium">{unit}</span> : null}
      </p>
      <div
        className={cn(
          "mt-auto space-y-1",
          isHighlighted ? "font-medium" : "text-sm text-muted-foreground",
        )}
      >
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </article>
  )
}
