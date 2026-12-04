import { useEffect, useRef, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const PREFERENCE_SOURCES = {
  wishes: {
    label: "Z přihlášek",
    tooltip: "Spolubydlící si účastníci vybírají ve správě přihlášky.",
  },
  gender: {
    label: "Přednastavená otázka",
    tooltip: "Vychází z odpovědí účastníků na přednastavenou otázku o pohlaví pro ubytování.",
  },
  question: {
    label: "Vlastní otázka",
    tooltip: "Vychází z odpovědí účastníků na otázku, kterou jste přidali do přihlášky.",
  },
} as const

/** Where a preference's answers come from; a tap opens the tooltip on touch screens too. */
export function PreferenceSourceBadge({ id, wishes }: { id: string; wishes: string }) {
  const [isOpen, setOpen] = useState(false)
  const badgeRef = useRef<HTMLSpanElement>(null)
  const source =
    id === wishes
      ? PREFERENCE_SOURCES.wishes
      : id === "gender"
        ? PREFERENCE_SOURCES.gender
        : PREFERENCE_SOURCES.question

  useEffect(() => {
    if (!isOpen) return

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!badgeRef.current?.contains(event.target as Node)) setOpen(false)
    }

    document.addEventListener("pointerdown", closeOnOutsidePointer, true)
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer, true)
  }, [isOpen])

  return (
    <Tooltip
      open={isOpen}
      onOpenChange={setOpen}
    >
      <TooltipTrigger
        asChild
        onClick={(event) => {
          event.preventDefault()
          setOpen(true)
        }}
      >
        <Badge
          ref={badgeRef}
          variant="secondary"
          tabIndex={0}
        >
          {source.label}
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-full sm:max-w-xs">{source.tooltip}</TooltipContent>
    </Tooltip>
  )
}
