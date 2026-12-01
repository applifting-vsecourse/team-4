import type { ReactNode } from "react"

import { SECTIONS } from "@/app/routes"
import { CardTitleRow } from "@/components/CardTitleRow"
import { DefinitionList, DefinitionRow } from "@/components/DefinitionList"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

import {
  transportDirectionSchema,
  type RegistrationNeeds,
} from "@/features/registrations/api/registrationSchemas"
import {
  DIET_LABELS,
  DIRECTION_LABELS,
  NO_DIET_RESTRICTION,
  NOT_PROVIDED,
  TRANSPORT_FIELDS,
  TRANSPORT_LABELS,
} from "@/features/registrations/lib/registrationNeeds"

export type RegistrationNeedsSummaryProps = {
  values: RegistrationNeeds
  /** E.g. the organizer's "Upravit". */
  action?: ReactNode
  /** `grid` puts the values side by side on a wide page, e.g. the organizer's detail. */
  layout?: "stacked" | "grid"
}

// Detail přihlášky, participant and organizer (F63): the stored transport,
// diet and health data. Empty values read "Neuvedeno", never "Bez omezení".
export function RegistrationNeedsSummary({
  values,
  action,
  layout = "stacked",
}: RegistrationNeedsSummaryProps) {
  const hasDiet = values.hasNoDietRestriction || values.diet.length > 0 || values.dietNote !== ""
  const health = (
    <DefinitionRow label="Zdravotní omezení">
      <span className="whitespace-pre-line">{values.health || NOT_PROVIDED}</span>
    </DefinitionRow>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitleRow
          title="Doprava, strava a zdraví"
          action={action}
        />
      </CardHeader>
      <CardContent>
        <DefinitionList layout={layout}>
          {transportDirectionSchema.options.map((direction) => {
            const fields = TRANSPORT_FIELDS[direction]
            const choice = values[fields.choice]
            const note = values[fields.note]
            return (
              <DefinitionRow
                key={direction}
                label={`Doprava ${DIRECTION_LABELS[direction].toLowerCase()}`}
              >
                {choice || note ? (
                  <div className="space-y-1">
                    {choice ? <p>{TRANSPORT_LABELS[choice]}</p> : null}
                    {note ? <p className="wrap-break-word">{note}</p> : null}
                  </div>
                ) : (
                  NOT_PROVIDED
                )}
              </DefinitionRow>
            )
          })}
          <DefinitionRow
            label="Strava"
            id={SECTIONS.registrationDiet}
          >
            {hasDiet ? (
              <div className="space-y-2">
                {values.hasNoDietRestriction || values.diet.length > 0 ? (
                  <ul className="flex flex-wrap gap-2">
                    {values.hasNoDietRestriction ? (
                      <li>
                        <Badge variant="secondary">{NO_DIET_RESTRICTION}</Badge>
                      </li>
                    ) : null}
                    {values.diet.map((choice) => (
                      <li key={choice}>
                        <Badge variant="secondary">{DIET_LABELS[choice]}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {values.dietNote ? <p className="wrap-break-word">{values.dietNote}</p> : null}
              </div>
            ) : (
              NOT_PROVIDED
            )}
          </DefinitionRow>
          {layout === "stacked" ? health : null}
        </DefinitionList>
        {/* Health is free text: below the short values, at a readable width. */}
        {layout === "grid" ? (
          <DefinitionList
            layout="stacked"
            className="mt-4 max-w-prose"
          >
            {health}
          </DefinitionList>
        ) : null}
      </CardContent>
    </Card>
  )
}
