import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Notice } from "@/components/Notice"
import { Button } from "@/components/ui/button"
import { formatPragueDateTime } from "@/lib/date"

import type { SubscriptionPurchase } from "@/features/plans/api/planSchemas"
import { RetryPurchaseButton } from "@/features/plans/components/PurchasePayment/RetryPurchaseButton"
import { returnSearch, returnTarget, type PlanReturn } from "@/features/plans/lib/planReturn"

type PurchaseResultProps = {
  organizationId: string
  purchase: SubscriptionPurchase
  from: PlanReturn
}

/** A completed purchase, or one that can no longer be paid, with the way on. */
export function PurchaseResult({ organizationId, purchase, from }: PurchaseResultProps) {
  const target = returnTarget(organizationId, from)
  const backToPlan = (
    <Button
      asChild
      variant={target ? "outline" : "default"}
      size="sm"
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

  if (purchase.status === "succeeded" && purchase.period) {
    return (
      <Notice
        tone="success"
        role="status"
        title={
          purchase.period.kind === "renewal" ? "Předplatné je obnovené" : "Předplatné je aktivní"
        }
      >
        <p>Platí do {formatPragueDateTime(purchase.period.endsAt)}.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {target ? (
            <Button
              asChild
              size="sm"
            >
              <Link
                to={target.to}
                params={target.params}
              >
                {target.label}
              </Link>
            </Button>
          ) : null}
          {backToPlan}
        </div>
      </Notice>
    )
  }

  if (purchase.status === "failed") {
    return (
      <Notice
        tone="error"
        title="Platba se nezdařila"
      >
        <p>Tarif organizace zůstává beze změny.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <RetryPurchaseButton
            organizationId={organizationId}
            plan={purchase.plan}
            from={from}
          />
          {backToPlan}
        </div>
      </Notice>
    )
  }

  return (
    <Notice
      tone="warning"
      title="Tento nákup už nelze dokončit"
    >
      <p>Tarif organizace se mezitím změnil.</p>
      <div className="mt-3 flex flex-wrap gap-2">{backToPlan}</div>
    </Notice>
  )
}
