import { useState } from "react"
import { IconChevronDown } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

export function FoldedText({ label, text }: { label: string; text: string }) {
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
