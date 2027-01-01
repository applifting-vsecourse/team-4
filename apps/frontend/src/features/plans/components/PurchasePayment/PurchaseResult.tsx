import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Notice } from "@/components/Notice"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { formatPragueDateTime } from "@/lib/date"

import type { PurchaseKind, SubscriptionPurchase } from "@/features/plans/api/planSchemas"
import { PurchaseDetails } from "@/features/plans/components/PurchaseDetails"
import { RetryPurchaseButton } from "@/features/plans/components/PurchasePayment/RetryPurchaseButton"
import { returnSearch, returnTarget, type PlanReturn } from "@/features/plans/lib/planReturn"
import { PLAN_NAMES } from "@/features/plans/lib/plans"

const SUCCESS_TITLES: Record<PurchaseKind, string> = {
  activation: "Předplatné je aktivní",
  renewal: "Předplatné je obnovené",
  change: "Změna předplatného je naplánovaná",
}

type PurchaseResultProps = {
  organizationId: string
  organizationName: string
  purchase: SubscriptionPurchase
  from: PlanReturn
}

/**
 * A completed purchase, or one that can no longer be paid: its result above
 * what was bought, with the way on at the card's end like the payment itself.
 */
export function PurchaseResult({
  organizationId,
  organizationName,
  purchase,
  from,
}: PurchaseResultProps) {
  const target = returnTarget(organizationId, from)
  const backToPlan = (isPrimary: boolean) => (
    <Button
      asChild
      variant={isPrimary ? "default" : "outline"}
    >
      <Link
        to={ROUTES.organizationSettings}
        params={{ organizationId }}
        search={returnSearch(from)}
      >
        Zpět na Tarif a platby
      </Link>
    </Button>
  )

  let notice: ReactNode
  let actions: ReactNode
  if (purchase.status === "succeeded" && purchase.period) {
    notice = (
      <Notice
        tone="success"
        role="status"
        title={SUCCESS_TITLES[purchase.period.kind]}
      >
        {purchase.period.kind === "change"
          ? `${PLAN_NAMES[purchase.plan]} platí od ${formatPragueDateTime(purchase.period.startsAt)} do ${formatPragueDateTime(purchase.period.endsAt)}.`
          : `Platí do ${formatPragueDateTime(purchase.period.endsAt)}.`}
      </Notice>
    )
    actions = (
      <>
        {backToPlan(!target)}
        {target ? (
          <Button asChild>
            <Link
              to={target.to}
              params={target.params}
              hash={target.hash}
            >
              {target.label}
            </Link>
          </Button>
        ) : null}
      </>
    )
  } else if (purchase.status === "failed") {
    notice = (
      <Notice
        tone="error"
        title="Platba se nezdařila"
      >
        Tarif organizace zůstává beze změny.
      </Notice>
    )
    actions = (
      <>
        {backToPlan(false)}
        <RetryPurchaseButton
          organizationId={organizationId}
          plan={purchase.plan}
          from={from}
        />
      </>
    )
  } else {
    notice = (
      <Notice
        tone="warning"
        title="Tento nákup už nelze dokončit"
      >
        Tarif organizace se mezitím změnil.
      </Notice>
    )
    actions = backToPlan(true)
  }

  return (
    <Card>
      <CardContent>
        <div className="space-y-6">
          {notice}
          <PurchaseDetails
            organizationName={organizationName}
            plan={purchase.plan}
            amountMinor={purchase.amountMinor}
            period={purchase.period}
            layout="grid"
          />
          <div className="flex flex-wrap justify-end gap-2">{actions}</div>
        </div>
      </CardContent>
    </Card>
  )
}
