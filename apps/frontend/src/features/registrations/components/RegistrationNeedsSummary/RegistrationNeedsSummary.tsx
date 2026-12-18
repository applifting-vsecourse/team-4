import { type ReactNode } from "react"

import { SECTIONS } from "@/app/routes"
import { CardTitleRow } from "@/components/CardTitleRow"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

import { type RegistrationNeeds } from "@/features/registrations/api/registrationSchemas"
import { RegistrationNeedsList } from "@/features/registrations/components/RegistrationNeedsList/RegistrationNeedsList"

export type RegistrationNeedsSummaryProps = {
  values: RegistrationNeeds
  /** E.g. the organizer's "Upravit". */
  action?: ReactNode
  /** `grid` puts the values side by side on a wide page, e.g. the organizer's detail. */
  layout?: "stacked" | "grid"
  /** Tighter card spacing for the participant's registration detail only. */
  compact?: boolean
}

// Detail přihlášky, participant and organizer: the stored transport, diet and
// health data. Empty values read "Neuvedeno", never "Bez omezení".
export function RegistrationNeedsSummary({
  values,
  action,
  layout = "stacked",
  compact: isCompact = false,
}: RegistrationNeedsSummaryProps) {
  return (
    <Card padding={isCompact ? "compact" : "default"}>
      <CardHeader className={isCompact ? "mt-2" : undefined}>
        <div className={isCompact ? "mb-2" : undefined}>
          <CardTitleRow
            title="Doprava, strava a zdraví"
            action={action}
          />
        </div>
      </CardHeader>
      <CardContent className={isCompact ? "mb-2" : undefined}>
        <RegistrationNeedsList
          values={values}
          layout={layout}
          dietId={SECTIONS.registrationDiet}
        />
      </CardContent>
    </Card>
  )
}
