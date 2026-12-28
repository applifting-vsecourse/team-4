import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import {
  transportDirectionSchema,
  type DietChoice,
  type RegistrationNeeds,
} from "@/features/registrations/api/registrationSchemas"
import { TransportDirectionField } from "@/features/registrations/components/RegistrationNeedsFields/TransportDirectionField"
import {
  DIET_CHOICES,
  DIET_LABELS,
  NO_DIET_RESTRICTION,
  type RegistrationNeedsErrors,
} from "@/features/registrations/lib/registrationNeeds"

export type RegistrationNeedsFieldsProps = {
  defaultValue: RegistrationNeeds
  /** Fields are uncontrolled; this reports every edit to the form that owns the state. */
  onChange?: (needs: RegistrationNeeds) => void
  errors?: RegistrationNeedsErrors
  hasAdjacentTerms: boolean
}

// Přihláška na akci / Úprava přihlášky: transport each way, required, and
// optional diet and health data, entered once for the whole registration. "Bez
// omezení" and the predefined diet choices are mutually exclusive: picking one
// clears the other.
export function RegistrationNeedsFields({
  defaultValue,
  onChange,
  errors = {},
  hasAdjacentTerms,
}: RegistrationNeedsFieldsProps) {
  const [needs, setNeeds] = useState(defaultValue)

  const update = (change: Partial<RegistrationNeeds>) => {
    const next = { ...needs, ...change }
    setNeeds(next)
    onChange?.(next)
  }

  const toggleDiet = (choice: DietChoice, isChecked: boolean) =>
    update({
      diet: isChecked ? [...needs.diet, choice] : needs.diet.filter((item) => item !== choice),
      hasNoDietRestriction: isChecked ? false : needs.hasNoDietRestriction,
    })

  const hasDietSelection = needs.hasNoDietRestriction || needs.diet.length > 0

  return (
    <div className="flex w-full flex-col gap-6">
      <FieldSet>
        <FieldLegend>Doprava</FieldLegend>
        {hasAdjacentTerms ? (
          <FieldDescription>
            Navazující termíny jsou jeden pobyt, mezi nimi se necestuje.
          </FieldDescription>
        ) : null}
        <div className="grid gap-6 sm:grid-cols-2">
          {transportDirectionSchema.options.map((direction) => (
            <TransportDirectionField
              key={direction}
              direction={direction}
              needs={needs}
              errors={errors}
              onChange={update}
            />
          ))}
        </div>
      </FieldSet>

      <FieldSet>
        <FieldLegend className="flex w-full justify-between">
          Strava{" "}
          {hasDietSelection ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => update({ hasNoDietRestriction: false, diet: [] })}
            >
              Zrušit výběr
            </Button>
          ) : null}
        </FieldLegend>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            orientation="horizontal"
            className="sm:col-span-2"
          >
            <Checkbox
              id="needs-diet-none"
              aria-invalid={errors.diet ? true : undefined}
              aria-describedby={errors.diet ? "needs-diet-error" : undefined}
              checked={needs.hasNoDietRestriction}
              onCheckedChange={(state) =>
                update({
                  hasNoDietRestriction: state === true,
                  diet: state === true ? [] : needs.diet,
                })
              }
            />
            <FieldLabel htmlFor="needs-diet-none">{NO_DIET_RESTRICTION}</FieldLabel>
          </Field>
          {DIET_CHOICES.map((choice) => (
            <Field
              key={choice}
              orientation="horizontal"
            >
              <Checkbox
                id={`needs-diet-${choice}`}
                checked={needs.diet.includes(choice)}
                onCheckedChange={(state) => toggleDiet(choice, state === true)}
              />
              <FieldLabel htmlFor={`needs-diet-${choice}`}>{DIET_LABELS[choice]}</FieldLabel>
            </Field>
          ))}
        </div>
        <FieldError id="needs-diet-error">{errors.diet}</FieldError>
        <Field data-invalid={errors.dietNote ? true : undefined}>
          <FieldLabel htmlFor="needs-diet-note">Poznámka ke stravě</FieldLabel>
          <Input
            id="needs-diet-note"
            placeholder="Např. alergie na ořechy"
            value={needs.dietNote}
            onChange={(event) => update({ dietNote: event.target.value })}
            aria-invalid={errors.dietNote ? true : undefined}
            aria-describedby={errors.dietNote ? "needs-diet-note-error" : undefined}
          />
          <FieldError id="needs-diet-note-error">{errors.dietNote}</FieldError>
        </Field>
      </FieldSet>

      <FieldSet>
        <FieldLegend>Zdravotní omezení</FieldLegend>
        <Field data-invalid={errors.health ? true : undefined}>
          <Textarea
            id="needs-health"
            aria-label="Zdravotní omezení"
            placeholder="Popište omezení, léky nebo důležité informace."
            rows={4}
            value={needs.health}
            onChange={(event) => update({ health: event.target.value })}
            aria-invalid={errors.health ? true : undefined}
            aria-describedby={errors.health ? "needs-health-error" : undefined}
          />
          <FieldError id="needs-health-error">{errors.health}</FieldError>
        </Field>
      </FieldSet>
    </div>
  )
}
