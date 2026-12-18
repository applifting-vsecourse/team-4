import { useState } from "react"

import { DatePicker } from "@/components/ui/date-picker"
import { Field, FieldLabel } from "@/components/ui/field"

// A period: the end cannot be picked before the start, nor the start after the end.
export function DatePickerDemo() {
  const [start, setStart] = useState("")
  const [end, setEnd] = useState("")
  return (
    <Field>
      <FieldLabel htmlFor="ds-date">Začátek</FieldLabel>
      <DatePicker
        id="ds-date"
        value={start}
        onChange={setStart}
        disabledAfter={end || undefined}
      />
      <FieldLabel htmlFor="ds-date-end">Konec</FieldLabel>
      <DatePicker
        id="ds-date-end"
        value={end}
        onChange={setEnd}
        disabledBefore={start || undefined}
      />
    </Field>
  )
}
