import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { Money } from "@/components/Money"
import { formatPragueDateTime } from "@/lib/date"
import { PREMIUM_FEATURE_NAMES } from "@/lib/premiumFeatures"

import type { SubscriptionPlan } from "@/features/plans/api/planSchemas"
import { monthlyEquivalent, PLAN_NAMES } from "@/features/plans/lib/plans"

type PurchaseDetailsProps = {
  organizationName: string
  plan: SubscriptionPlan
  amountMinor: number
  period: { kind: "activation" | "renewal"; startsAt: string; endsAt: string } | null
}

const FEATURES = Object.values(PREMIUM_FEATURE_NAMES).join(", ")

/** What is being bought, before and during the test payment. */
export function PurchaseDetails({
  organizationName,
  plan,
  amountMinor,
  period,
}: PurchaseDetailsProps) {
  const perMonth = monthlyEquivalent(plan, amountMinor)
  return (
    <div className="space-y-4">
      <DefinitionList>
        <DefinitionRow label="Organizace">{organizationName}</DefinitionRow>
        <DefinitionRow label="Tarif">{PLAN_NAMES[plan]}</DefinitionRow>
      </DefinitionList>
      {/* The features are a sentence, too long for a value beside its label. */}
      <DefinitionList layout="stacked">
        <DefinitionRow label="Funkce">{FEATURES}</DefinitionRow>
      </DefinitionList>
      <DefinitionList>
        {period ? (
          <DefinitionRow label="Platnost">
            {period.kind === "activation"
              ? `Od zaplacení do ${formatPragueDateTime(period.endsAt)}`
              : `${formatPragueDateTime(period.startsAt)} – ${formatPragueDateTime(period.endsAt)}`}
          </DefinitionRow>
        ) : null}
        {perMonth ? <DefinitionRow label="Měsíčně vychází">{perMonth}</DefinitionRow> : null}
        <DefinitionRow
          label="K úhradě"
          isEmphasised
        >
          <Money
            minor={amountMinor}
            isEmphasised
          />
        </DefinitionRow>
      </DefinitionList>
    </div>
  )
}
