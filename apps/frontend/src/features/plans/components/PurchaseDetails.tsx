import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { Money } from "@/components/Money"
import { formatPragueDateTime } from "@/lib/date"
import { PREMIUM_FEATURE_NAMES } from "@/lib/premiumFeatures"

import type { PurchaseKind, SubscriptionPlan } from "@/features/plans/api/planSchemas"
import { monthlyEquivalent, PLAN_NAMES } from "@/features/plans/lib/plans"

type PurchaseDetailsProps = {
  organizationName: string
  plan: SubscriptionPlan
  amountMinor: number
  period: { kind: PurchaseKind; startsAt: string; endsAt: string } | null
  /** `inline` in the narrow summary dialog, `grid` across the payment page. */
  layout?: "inline" | "grid"
}

const FEATURES = Object.values(PREMIUM_FEATURE_NAMES).join(", ")

/** What is being bought, before and during the test payment. */
export function PurchaseDetails({
  organizationName,
  plan,
  amountMinor,
  period,
  layout = "inline",
}: PurchaseDetailsProps) {
  const perMonth = monthlyEquivalent(plan, amountMinor)
  const validity = period ? (
    <DefinitionRow label="Platnost">
      {period.kind === "activation"
        ? `Od zaplacení do ${formatPragueDateTime(period.endsAt)}`
        : `${formatPragueDateTime(period.startsAt)} – ${formatPragueDateTime(period.endsAt)}`}
    </DefinitionRow>
  ) : null
  const monthly = perMonth ? (
    <DefinitionRow label="Měsíčně vychází">{perMonth}</DefinitionRow>
  ) : null
  const total = (
    <DefinitionRow
      label="K úhradě"
      isEmphasised
    >
      <Money
        minor={amountMinor}
        isEmphasised
      />
    </DefinitionRow>
  )
  // The features are a sentence, too long for a value beside its label or in a column.
  const features = (
    <DefinitionList layout="stacked">
      <DefinitionRow label="Funkce">{FEATURES}</DefinitionRow>
    </DefinitionList>
  )

  if (layout === "grid") {
    return (
      <div className="space-y-4">
        <DefinitionList layout="grid">
          <DefinitionRow label="Organizace">{organizationName}</DefinitionRow>
          <DefinitionRow label="Tarif">{PLAN_NAMES[plan]}</DefinitionRow>
          {validity}
          {/* In columns the total leads; the inline list ends with it below a rule. */}
          {total}
          {monthly}
        </DefinitionList>
        {features}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <DefinitionList>
        <DefinitionRow label="Organizace">{organizationName}</DefinitionRow>
        <DefinitionRow label="Tarif">{PLAN_NAMES[plan]}</DefinitionRow>
      </DefinitionList>
      {features}
      <DefinitionList>
        {validity}
        {monthly}
        {total}
      </DefinitionList>
    </div>
  )
}
