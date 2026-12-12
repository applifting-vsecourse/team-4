import { RequiredMark } from "@/components/RequiredMark"
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

import {
  transportChoiceSchema,
  type RegistrationNeeds,
  type TransportDirection,
} from "@/features/registrations/api/registrationSchemas"
import {
  DIRECTION_LABELS,
  TRANSPORT_FIELDS,
  TRANSPORT_LABELS,
  type RegistrationNeedsErrors,
} from "@/features/registrations/lib/registrationNeeds"

const NOTE_PLACEHOLDER: Record<TransportDirection, string> = {
  there: "Např. přistoupím v Brně",
  back: "Např. vyzvedne mě rodič",
}

// One way of the journey: own or shared, never cleared once chosen.
export function TransportDirectionField({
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
      <Field data-invalid={noteError ? true : undefined}>
        <FieldLabel htmlFor={`${id}-note`}>Poznámka</FieldLabel>
        <Input
          id={`${id}-note`}
          aria-label={`Poznámka k dopravě ${label.toLowerCase()}`}
          placeholder={NOTE_PLACEHOLDER[direction]}
          value={note}
          onChange={(event) => onChange({ [fields.note]: event.target.value })}
          aria-invalid={noteError ? true : undefined}
          aria-describedby={noteError ? `${id}-note-error` : undefined}
        />
        <FieldError id={`${id}-note-error`}>{noteError}</FieldError>
      </Field>
    </FieldSet>
  )
}
