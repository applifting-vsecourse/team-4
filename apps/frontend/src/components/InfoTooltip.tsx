import { useState } from "react"
import { IconInfoCircle } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

type InfoTooltipProps = {
  label: string
  text: string
}

/** Supplementary help: hover or focus to read, click or tap to toggle. */
export function InfoTooltip({ label, text }: InfoTooltipProps) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Tooltip
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="disclosure"
          size="icon-sm"
          aria-label={label}
          onPointerDown={(event) => event.preventDefault()}
          onClick={(event) => {
            // Radix normally closes a tooltip on click; help also works on touch.
            event.preventDefault()
            setIsOpen((isCurrentlyOpen) => !isCurrentlyOpen)
          }}
        >
          <IconInfoCircle aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}
