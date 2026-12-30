import { useState } from "react"

import { DialogActions } from "@/components/DialogActions"
import { FormError } from "@/components/FormError"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import {
  DeterminationFields,
  type DeterminationFieldsProps,
} from "@/features/accommodation/components/DeterminationFields"
import { checkEntry } from "@/features/accommodation/lib/reason"

export type ManualDeterminationDialogProps = DeterminationFieldsProps & {
  isOpen: boolean
  person: string
  /** Replacing an earlier determination. */
  isChange?: boolean
  /** The save failed: what happens now, already worded; the determination is unchanged. */
  saveError?: string
  onOpenChange?: (isOpen: boolean) => void
  /** With it the dialog checks and sends what was entered. */
  onSubmit?: (determination: { value: string; reason: string }) => void
  isSaving?: boolean
}

// The effective value of a person whose answer determines no room. It holds for
// every term of the registration until the answer changes. Design only: every
// value is passed in.
export function ManualDeterminationDialog({
  isOpen,
  person,
  isChange = false,
  saveError,
  onOpenChange,
  onSubmit,
  isSaving = false,
  ...fields
}: ManualDeterminationDialogProps) {
  const [value, setValue] = useState(fields.value ?? "")
  const [reason, setReason] = useState(fields.reason ?? "")
  const [errors, setErrors] = useState<ReturnType<typeof checkEntry> | null>(null)
  const interactive = onSubmit
    ? {
        value,
        reason,
        onValueChange: setValue,
        onReasonChange: setReason,
        isDisabled: isSaving,
        valueError: errors?.valueError,
        reasonError: errors?.reasonError,
      }
    : {}

  const submit = () => {
    const checked = checkEntry(value, reason)
    setErrors(checked)
    if (!checked.valueError && !checked.reasonError) onSubmit?.({ value, reason: reason.trim() })
  }

  return (
    <Dialog
      open={isOpen}
      // A save in progress finishes before the dialog can close.
      onOpenChange={(isOpening) => (isSaving ? undefined : onOpenChange?.(isOpening))}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isChange ? "Změnit určení ubytování" : "Určit ubytování"}</DialogTitle>
          <DialogDescription>{person} · všechny termíny přihlášky</DialogDescription>
        </DialogHeader>

        <DeterminationFields
          {...fields}
          {...interactive}
        />

        {saveError ? (
          <FormError
            title="Určení se nepodařilo uložit"
            message={saveError}
          />
        ) : null}

        <DialogActions
          submitLabel="Uložit určení"
          isPending={isSaving}
          onSubmit={submit}
        />
      </DialogContent>
    </Dialog>
  )
}
