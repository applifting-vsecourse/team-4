import type { ReactNode } from "react"

import { PendingButton } from "@/components/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"

type DialogActionsProps = {
  submitLabel: ReactNode
  isPending: boolean
  isDisabled?: boolean
  /** The action cannot be left while it runs; the dialog then refuses to close too. */
  isCancelDisabled?: boolean
  /** Without it the confirming button submits the dialog's form. */
  onSubmit?: () => unknown
  submitVariant?: "default" | "destructive"
  /** A secondary action at the start of the footer, e.g. deleting the edited record. */
  leading?: ReactNode
}

// The footer of a dialog that confirms one action: „Zrušit“ closes it, the
// confirming button spins while the action runs.
export function DialogActions({
  submitLabel,
  isPending,
  isDisabled = false,
  isCancelDisabled = false,
  onSubmit,
  submitVariant = "default",
  leading,
}: DialogActionsProps) {
  return (
    <DialogFooter>
      {leading ? <div className="flex sm:mr-auto">{leading}</div> : null}
      <DialogClose asChild>
        <Button
          type="button"
          variant="outline"
          disabled={isCancelDisabled}
        >
          Zrušit
        </Button>
      </DialogClose>
      <PendingButton
        variant={submitVariant}
        isPending={isPending}
        disabled={isDisabled}
        {...(onSubmit ? { type: "button", onClick: () => onSubmit() } : { type: "submit" })}
      >
        {submitLabel}
      </PendingButton>
    </DialogFooter>
  )
}
