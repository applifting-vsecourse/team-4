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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"

import {
  transportChoiceSchema,
  transportDirectionSchema,
  type DietChoice,
  type RegistrationNeeds,
  type TransportDirection,
} from "@/features/registrations/api/registrationSchemas"
import { RequiredMark } from "@/features/registrations/components/RequiredMark"
import {
  DIET_CHOICES,
  DIET_LABELS,
  DIRECTION_LABELS,
  NO_DIET_RESTRICTION,
  TRANSPORT_FIELDS,
  TRANSPORT_LABELS,
  type RegistrationNeedsErrors,
} from "@/features/registrations/lib/registrationNeeds"

export type RegistrationNeedsFieldsProps = {
  defaultValue: RegistrationNeeds
  /** Fields are uncontrolled; this reports every edit to the form that owns the state. */
  onChange?: (needs: RegistrationNeeds) => void
  errors?: RegistrationNeedsErrors
}

// Přihláška na akci / Úprava přihlášky (F63): transport each way, required
// (S5-03), and optional diet and health data, entered once for the whole
// registration. "Bez omezení" and the predefined diet choices are mutually
// exclusive: picking one clears the other.
export function RegistrationNeedsFields({
  defaultValue,
  onChange,
  errors = {},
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
      <div className="rounded-lg border border-border bg-background p-4 sm:p-5">
        <FieldSet>
          <FieldLegend>Doprava</FieldLegend>
          <FieldDescription>
            Jednou za přihlášku. Navazující termíny jsou jeden pobyt, mezi nimi se necestuje.
          </FieldDescription>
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
      </div>

      <div className="rounded-lg border border-border bg-background p-4 sm:p-5">
        <FieldSet>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FieldLegend>Strava</FieldLegend>
            {hasDietSelection ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => update({ hasNoDietRestriction: false, diet: [] })}
              >
                Zrušit výběr
              </Button>
            ) : null}
          </div>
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
            <FieldLabel htmlFor="needs-diet-note">Vlastní text ke stravě</FieldLabel>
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
      </div>

      <div className="rounded-lg border border-border bg-background p-4 sm:p-5">
        <FieldSet>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FieldLegend>Zdravotní omezení</FieldLegend>
          </div>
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
    </div>
  )
}

const NOTE_PLACEHOLDER: Record<TransportDirection, string> = {
  there: "Např. přistoupím v Brně",
  back: "Např. vyzvedne mě rodič",
}

// One way of the journey: own or shared, never cleared once chosen (S5-03).
// An empty note opens on request, so the form stays short on a phone.
function TransportDirectionField({
  direction,
  needs,
  errors,
  onChange,
}: {
  direction: TransportDirection
  needs: RegistrationNeeds
  errors: RegistrationNeedsErrors
  onChange: (change: Partial<RegistrationNeeds>) => void
}) {
  const fields = TRANSPORT_FIELDS[direction]
  const note = needs[fields.note]
  const [isNoteOpen, setIsNoteOpen] = useState(note !== "")
  const id = `needs-transport-${direction}`
  const choiceError = errors[fields.choice]
  const noteError = errors[fields.note]
  const label = DIRECTION_LABELS[direction]

  return (
    <FieldSet data-invalid={choiceError ? true : undefined}>
      <FieldLegend variant="label">
        {label} <RequiredMark />
      </FieldLegend>
      <RadioGroup
        value={needs[fields.choice] ?? ""}
        onValueChange={(value) => onChange({ [fields.choice]: transportChoiceSchema.parse(value) })}
        aria-label={`Doprava ${label.toLowerCase()}`}
        aria-required
        aria-invalid={choiceError ? true : undefined}
        aria-describedby={choiceError ? `${id}-error` : undefined}
      >
        {transportChoiceSchema.options.map((choice) => (
          <Field
            key={choice}
            orientation="horizontal"
          >
            <RadioGroupItem
              id={`${id}-${choice}`}
              value={choice}
            />
            <FieldLabel htmlFor={`${id}-${choice}`}>{TRANSPORT_LABELS[choice]}</FieldLabel>
          </Field>
        ))}
      </RadioGroup>
      {choiceError ? <FieldError id={`${id}-error`}>{choiceError}</FieldError> : null}
      {isNoteOpen || noteError ? (
        <Field data-invalid={noteError ? true : undefined}>
          <FieldLabel htmlFor={`${id}-note`}>Poznámka k dopravě {label.toLowerCase()}</FieldLabel>
          <Input
            id={`${id}-note`}
            placeholder={NOTE_PLACEHOLDER[direction]}
            value={note}
            onChange={(event) => onChange({ [fields.note]: event.target.value })}
            aria-invalid={noteError ? true : undefined}
            aria-describedby={noteError ? `${id}-note-error` : undefined}
          />
          <FieldError id={`${id}-note-error`}>{noteError}</FieldError>
        </Field>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => setIsNoteOpen(true)}
        >
          Přidat poznámku k dopravě {label.toLowerCase()}
        </Button>
      )}
    </FieldSet>
  )
}
