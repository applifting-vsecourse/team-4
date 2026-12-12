import { useState } from "react"

import { Combobox } from "@/components/ui/combobox"

const EVENTS = [
  { value: "summer", label: "Letní tábor 2027" },
  { value: "winter", label: "Zimní lyžařský kurz 2027" },
  { value: "weekend", label: "Víkendovka Javor" },
]

export function EventCombobox() {
  const [value, setValue] = useState("")
  return (
    <Combobox
      aria-label="Akce"
      options={EVENTS}
      value={value}
      onValueChange={setValue}
      placeholder="Vyberte akci"
      searchPlaceholder="Hledat akci…"
      emptyText="Nic nenalezeno."
    />
  )
}
