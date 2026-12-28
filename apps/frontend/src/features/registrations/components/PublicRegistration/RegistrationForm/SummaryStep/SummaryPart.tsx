import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"

type SummaryPartProps = {
  title: string
  onChange: () => void
  children: ReactNode
}

/** One done step in the summary: its values and „Změnit“, which opens the step again. */
export function SummaryPart({ title, onChange, children }: SummaryPartProps) {
  return (
    <section
      aria-label={title}
      className="space-y-3 pt-6 first:pt-0"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-h4">{title}</h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Změnit ${title.toLowerCase()}`}
          onClick={onChange}
        >
          Změnit
        </Button>
      </div>
      {children}
    </section>
  )
}
