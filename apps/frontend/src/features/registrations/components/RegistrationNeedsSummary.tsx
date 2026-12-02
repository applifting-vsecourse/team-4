import { useState, type ReactNode } from "react"
import { IconChevronDown } from "@tabler/icons-react"

import { SECTIONS } from "@/app/routes"
import { CardTitleRow } from "@/components/CardTitleRow"
import { DefinitionList, DefinitionRow } from "@/components/DefinitionList"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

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
  return (
    <Card>
      <CardHeader>
        <CardTitleRow
          title="Doprava, strava a zdraví"
          action={action}
        />
      </CardHeader>
      <CardContent>
        <RegistrationNeedsList
          values={values}
          layout={layout}
          dietId={SECTIONS.registrationDiet}
        />
      </CardContent>
    </Card>
  )
}

type RegistrationNeedsListProps = {
  values: RegistrationNeeds
  layout?: "stacked" | "grid"
  /** Only where a link points at the diet (`#strava`). */
  dietId?: string
  /** The health text stays behind „Zobrazit“ until asked for, e.g. in the form's summary (S5-T08). */
  isHealthFolded?: boolean
}

/** The transport, diet and health values without a frame of their own. */
export function RegistrationNeedsList({
  values,
  layout = "stacked",
  dietId,
  isHealthFolded = false,
}: RegistrationNeedsListProps) {
  const hasDiet = values.hasNoDietRestriction || values.diet.length > 0 || values.dietNote !== ""
  const health = (
    <DefinitionRow label="Zdravotní omezení">
      {values.health && isHealthFolded ? (
        <FoldedText
          label="zdravotní omezení"
          text={values.health}
        />
      ) : (
        <span className="whitespace-pre-line">{values.health || NOT_PROVIDED}</span>
      )}
    </DefinitionRow>
  )

  return (
    <>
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
          id={dietId}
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
    </>
  )
}

function FoldedText({ label, text }: { label: string; text: string }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="group -ml-3"
          aria-label={`${isOpen ? "Skrýt" : "Zobrazit"} ${label}`}
        >
          {isOpen ? "Skrýt" : "Zobrazit"}
          <IconChevronDown
            aria-hidden
            className="transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="whitespace-pre-line">{text}</p>
      </CollapsibleContent>
    </Collapsible>
  )
}
