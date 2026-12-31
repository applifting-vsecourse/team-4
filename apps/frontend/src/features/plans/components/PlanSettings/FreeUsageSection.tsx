import { Card, CardContent } from "@/components/ui/card"
import { CollapsibleSection } from "@/components/ui/collapsible-section"

import type { Entitlement } from "@/features/plans/api/planSchemas"
import { UsageMeter } from "@/features/plans/components/UsageMeter"

type FreeUsageSectionProps = {
  limits: NonNullable<Entitlement["limits"]>
  usage: Entitlement["usage"]
}

// The organization's events count once created, drafts included, and never
// come back; confirmed people are limited per event, so their use is shown in
// each event's Vyhodnocení.
export function FreeUsageSection({ limits, usage }: FreeUsageSectionProps) {
  const isReached = usage.events >= limits.events
  return (
    <CollapsibleSection
      headingId="free-usage-heading"
      title="Využití Free"
      alwaysOpen
    >
      <Card>
        <CardContent>
          <div className="space-y-6">
            <UsageMeter
              label="Vytvořené akce"
              used={usage.events}
              limit={limits.events}
            >
              {isReached
                ? "Limit akcí je vyčerpaný a neobnovuje se. Další akci vytvoříte s Premium."
                : "Počítá se každá vytvořená akce včetně konceptu. Čerpání se neobnovuje a smazání ani zrušení akce ho nevrátí."}
            </UsageMeter>
            <div className="space-y-1.5">
              <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-medium">Potvrzení účastníci</span>
                <span>nejvýše {limits.confirmedParticipantsPerEvent} v každé akci</span>
              </p>
              <p className="text-sm text-muted-foreground">
                Každý člověk s potvrzenou účastí se počítá jednou, i ve více termínech. Využití akce
                najdete v jejích Přihláškách na kartě Vyhodnocení.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </CollapsibleSection>
  )
}
