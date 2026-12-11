import { IconCheck } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

type DoneStepCardProps = {
  title: string
  summary: string
  onChange: () => void
}

/** A done step folded into one line above the current step; „Změnit“ opens it again. */
export function DoneStepCard({ title, summary, onChange }: DoneStepCardProps) {
  return (
    <Card>
      <CardContent>
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"
          >
            <IconCheck className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{title}</p>
            <p className="text-sm wrap-break-word text-muted-foreground">{summary}</p>
          </div>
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
      </CardContent>
    </Card>
  )
}
