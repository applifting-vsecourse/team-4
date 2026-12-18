import { IconLoader2 } from "@tabler/icons-react"

import { FormError } from "@/components/FormError"
import { Notice } from "@/components/Notice"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import {
  PENDING_REQUEST,
  PendingRequestLink,
} from "@/features/registrations/components/PendingRequestLink"
import { type ChangeTarget } from "@/features/registrations/hooks/useRegistrationChange"
import { type ChangeError } from "@/features/registrations/lib/changeErrors"
import { QUESTIONS_CHANGED } from "@/features/registrations/lib/changeReview"

const PREVIEW_FAILED = "Kontrolu změn se nepodařilo načíst. Zkuste to prosím znovu."

type ChangePreviewPendingProps = {
  target: ChangeTarget
  /** Why the preview could not be loaded; null while it loads. */
  previewError: ChangeError | null
  onClose: () => void
  onReload: () => void
  onRetry: () => void
}

// The review dialog until the server's preview of the change arrives, or why it did not.
export function ChangePreviewPending({
  target,
  previewError,
  onClose,
  onReload,
  onRetry,
}: ChangePreviewPendingProps) {
  // The questions changed since the form opened: only a reload helps.
  const isPreviewOutdated = previewError?.kind === "questions_changed"

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => (isOpen ? undefined : onClose())}
    >
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Kontrola změn přihlášky</DialogTitle>
          <DialogDescription className="sr-only">
            Původní a navržené údaje, dotčené termíny a změna ceny účasti a salda.
          </DialogDescription>
        </DialogHeader>
        {isPreviewOutdated ? (
          <Notice
            tone="error"
            title={QUESTIONS_CHANGED}
          />
        ) : previewError?.kind === "pending" ? (
          <Notice
            tone="warning"
            title={PENDING_REQUEST[target.kind]}
          />
        ) : previewError?.kind === "message" ? (
          <FormError message={previewError.isRetryable ? PREVIEW_FAILED : previewError.message} />
        ) : previewError ? (
          <FormError message={PREVIEW_FAILED} />
        ) : (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <IconLoader2 className="size-4 animate-spin" />
            Načítám kontrolu změn…
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Zpět k úpravám</Button>
          </DialogClose>
          {isPreviewOutdated ? (
            <Button onClick={onReload}>Načíst přihlášku znovu</Button>
          ) : previewError?.kind === "pending" ? (
            <PendingRequestLink target={target} />
          ) : previewError?.kind === "message" && previewError.isRetryable ? (
            <Button onClick={onRetry}>Zkusit znovu</Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
