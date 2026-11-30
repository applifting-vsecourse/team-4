import { IconCheck } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

type RegistrationStepRailProps = {
  steps: string[]
  /** Index of the current step. */
  current: number
  /** The furthest step reached; every step before it was completed. */
  reached: number
  onSelect: (step: number) => void
}

/**
 * Where the participant is in the stepped registration (S5-T03). From md up every step is named
 * on one line; below md only the current one, with „Krok 2 ze 4“ and progress. A step already
 * reached can be opened again; the form keeps every value.
 */
export function RegistrationStepRail({
  steps,
  current,
  reached,
  onSelect,
}: RegistrationStepRailProps) {
  return (
    <nav aria-label="Kroky přihlášky">
      <div className="space-y-2 md:hidden">
        <p className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-semibold">{steps[current]}</span>
          <span className="text-muted-foreground">
            Krok {current + 1} ze {steps.length}
          </span>
        </p>
        <Progress
          value={((current + 1) / steps.length) * 100}
          aria-label="Průběh přihlášky"
        />
      </div>
      <ol className="hidden gap-1 rounded-full bg-muted p-1 md:flex">
        {steps.map((title, index) => {
          const isCurrent = index === current
          const isDone = index < reached && !isCurrent
          const canOpen = index <= reached && !isCurrent
          const content = (
            <>
              <span
                aria-hidden
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  isCurrent && "bg-primary text-primary-foreground",
                  isDone && "bg-accent text-accent-foreground",
                  !isCurrent && !isDone && "border border-input",
                )}
              >
                {isDone ? <IconCheck className="size-4" /> : index + 1}
              </span>
              <span className="whitespace-nowrap">{title}</span>
              {isDone ? <span className="sr-only">, hotovo</span> : null}
            </>
          )
          return (
            <li
              key={title}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex min-w-0 flex-1 rounded-full text-sm",
                isCurrent && "bg-card font-semibold shadow-sm",
                !canOpen && !isCurrent && "text-muted-foreground",
              )}
            >
              {canOpen ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => onSelect(index)}
                  className="w-full justify-start"
                >
                  {content}
                </Button>
              ) : (
                <span className="flex w-full items-center gap-2 px-3 py-1.5">{content}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
