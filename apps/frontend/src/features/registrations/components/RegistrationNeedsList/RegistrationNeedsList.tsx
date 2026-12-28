import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"

import {
  transportDirectionSchema,
  type RegistrationNeeds,
} from "@/features/registrations/api/registrationSchemas"
import { FoldedText } from "@/features/registrations/components/RegistrationNeedsList/FoldedText"
import {
  DIET_LABELS,
  DIRECTION_LABELS,
  NO_DIET_RESTRICTION,
  NOT_PROVIDED,
  TRANSPORT_FIELDS,
  TRANSPORT_LABELS,
} from "@/features/registrations/lib/registrationNeeds"

type RegistrationNeedsListProps = {
  values: RegistrationNeeds
  layout?: "stacked" | "grid"
  /** Only where a link points at the diet (`#strava`). */
  dietId?: string
  /** The health text stays behind „Zobrazit“ until asked for, e.g. in the form's summary. */
  isHealthFolded?: boolean
}

/** The transport, diet and health values without a frame of their own. */
export function RegistrationNeedsList({
  values,
  layout = "stacked",
  dietId,
  isHealthFolded = false,
}: RegistrationNeedsListProps) {
  const dietChoices = [
    ...(values.hasNoDietRestriction ? [NO_DIET_RESTRICTION] : []),
    ...values.diet.map((choice) => DIET_LABELS[choice]),
  ].join(", ")
  const hasDiet = dietChoices !== "" || values.dietNote !== ""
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
            // Plain text like the other values; the note on its own line.
            <div className="space-y-1">
              {dietChoices ? <p>{dietChoices}</p> : null}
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
