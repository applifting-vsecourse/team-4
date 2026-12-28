import { IconArrowLeft } from "@tabler/icons-react"

import { PendingButton } from "@/components/PendingButton"
import { Button } from "@/components/ui/button"
import { formatCzk } from "@/lib/money"

type StepActionsProps = {
  /** The first step has no way back. */
  canGoBack: boolean
  /** The last step submits instead of moving on. */
  isLastStep: boolean
  totalMinor: number
  isSubmitting: boolean
  onBack: () => void
  onNext: () => void
}

/** The price and the way on, kept on screen while the step scrolls. */
export function StepActions({
  canGoBack,
  isLastStep,
  totalMinor,
  isSubmitting,
  onBack,
  onNext,
}: StepActionsProps) {
  return (
    <div className="sticky bottom-3 z-10 flex items-center gap-3 rounded-full bg-sidebar p-2 text-sidebar-foreground shadow-lg">
      {canGoBack ? (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label="Zpět"
          onClick={onBack}
        >
          <IconArrowLeft aria-hidden />
        </Button>
      ) : null}
      <section
        aria-labelledby="registration-total-heading"
        aria-live="polite"
        className="min-w-0 flex-1 text-right"
      >
        {/* Only the amount shows; the name stays for assistive tech. */}
        <p
          id="registration-total-heading"
          className="sr-only"
        >
          Cena vybraných termínů
        </p>
        <p className="font-mono text-base font-semibold">{formatCzk(totalMinor)}</p>
      </section>
      {isLastStep ? (
        <PendingButton
          type="submit"
          isPending={isSubmitting}
        >
          {isSubmitting ? "Odesílám přihlášku…" : "Odeslat přihlášku"}
        </PendingButton>
      ) : (
        <Button
          type="button"
          onClick={onNext}
        >
          Pokračovat
        </Button>
      )}
    </div>
  )
}
