import { Money } from "@/components/Money"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { formatPragueDateTime } from "@/lib/date"

import type { PurchaseOption } from "@/features/plans/api/planSchemas"
import { PurchaseSummaryDialog } from "@/features/plans/components/PlanSettings/PurchaseSummaryDialog"
import type { PlanReturn } from "@/features/plans/lib/planReturn"
import { monthlyEquivalent, PLAN_NAMES } from "@/features/plans/lib/plans"

type PurchaseOptionCardProps = {
  organizationId: string
  organizationName: string
  option: PurchaseOption
  from: PlanReturn
}

/** One plan to activate or change to, with its price and the period it adds. */
export function PurchaseOptionCard({
  organizationId,
  organizationName,
  option,
  from,
}: PurchaseOptionCardProps) {
  const perMonth = monthlyEquivalent(option.plan, option.amountMinor)
  return (
    <Card>
      <CardHeader>
        <CardTitle>{PLAN_NAMES[option.plan]}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-1">
          <p>
            <Money
              minor={option.amountMinor}
              isEmphasised
            />
            {perMonth ? <span className="text-muted-foreground"> · {perMonth} měsíčně</span> : null}
          </p>
          <p className="text-sm text-muted-foreground">
            {option.kind === "activation"
              ? `Od zaplacení do ${formatPragueDateTime(option.endsAt)}`
              : `${formatPragueDateTime(option.startsAt)} – ${formatPragueDateTime(option.endsAt)}`}
          </p>
        </div>
      </CardContent>
      <CardFooter className="justify-end">
        <PurchaseSummaryDialog
          organizationId={organizationId}
          organizationName={organizationName}
          option={option}
          from={from}
        />
      </CardFooter>
    </Card>
  )
}
