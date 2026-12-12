import { useId } from "react"

import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

// "Vše" is the first choice of every group: no filter on that dimension.
const ALL = "all"

type FacetProps = {
  legend: string
  value: string | undefined
  /** Undefined for "Vše": no filter on that dimension. */
  onValueChange: (value: string | undefined) => void
  options: { value: string; label: string }[]
  allLabel?: string
}

export function Facet({ legend, value, onValueChange, options, allLabel = "Vše" }: FacetProps) {
  const id = useId()
  return (
    <FieldSet>
      <FieldLegend variant="label">{legend}</FieldLegend>
      <RadioGroup
        aria-label={legend}
        value={value ?? ALL}
        onValueChange={(next) => onValueChange(next === ALL ? undefined : next)}
      >
        {[{ value: ALL, label: allLabel }, ...options].map((option) => (
          <Field
            key={option.value}
            orientation="horizontal"
          >
            <RadioGroupItem
              id={`${id}-${option.value}`}
              value={option.value}
            />
            <FieldLabel htmlFor={`${id}-${option.value}`}>{option.label}</FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  )
}
