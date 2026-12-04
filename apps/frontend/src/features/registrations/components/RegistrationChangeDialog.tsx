import { useState, type ReactNode } from "react"
import { IconRefresh } from "@tabler/icons-react"

import { FormError } from "@/components/FormError"
import { Notice } from "@/components/Notice"
import { PendingButton } from "@/components/PendingButton"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"

import {
  ChangeSummary,
  type ChangeSummaryProps,
} from "@/features/registrations/components/ChangeSummary"
import {
  CHANGE_COPY,
  ORGANIZER_MAIL_NOTICE,
  type ChangeAudience,
} from "@/features/registrations/lib/changeCopy"

/**
 * The move gives up a confirmed place for a term the organizer has not
 * decided yet (S3-01); it needs the participant's explicit consent.
 */
export type ReleaseConsent = {
  /** The new terms, e.g. "Turnus 3". */
  targetTerm: string
  /** The confirmed terms the participant gives up, e.g. "Turnus 1, Turnus 2". */
  lostTerm: string
  /** Initial state of the consent checkbox. */
  isGiven?: boolean
}

/** Terms added next to the current ones (F35-2c); evaluated like a new registration. */
export type AddedTerms = {
  /** E.g. "Turnus 3". */
  labels: string
  /** Already formatted price of the added terms, e.g. "4 500 Kč". */
  price: string
}

export type RegistrationChangeDialogProps = {
  isOpen: boolean
  /** Cancelling terms or the whole registration rather than editing it. */
  isCancellation?: boolean
  summary: ChangeSummaryProps
  /** A term in the change lies within the organizer's approval threshold. */
  isApprovalRequired?: boolean
  /** The threshold was reached after the form was opened; checked on submit. */
  isApprovalNewlyRequired?: boolean
  /** Terms or payments are affected, so the financial settlement is mentioned. */
  hasFinancialImpact?: boolean
  /** The health note changes: it is saved at once, even when the rest waits (#561). */
  isHealthChanged?: boolean
  release?: ReleaseConsent
  added?: AddedTerms
  errorMessage?: string
  /** The registration changed meanwhile; the proposal must not overwrite it. */
  isStale?: boolean
  /** What changed meanwhile; the registration itself unless told. */
  staleTitle?: string
  /**
   * Why the change cannot be confirmed now, with the way to resolve it in
   * place of the confirmation, e.g. a request to decide first (F10-1).
   */
  blocked?: { title: string; action: ReactNode }
  isSubmitting?: boolean
  onOpenChange?: (isOpen: boolean) => void
  /** Confirms the change; `isReleaseAccepted` is the state of the consent checkbox. */
  onConfirm?: (isReleaseAccepted: boolean) => void
  /** Loads the registration again after a stale proposal. */
  onReload?: () => void
  /** Who confirms: the sentences speak to the participant or to the organizer (F10-1). */
  audience?: ChangeAudience
}

// Moje přihlášky → Detail přihlášky → Úprava / odhlášení (F35-2a): the
// original and proposed registration before the participant confirms it.
// Either the change goes through directly or a request goes to the organizer.
// Design only: every value is passed in; the consent checkbox is the only state.
// The consent belongs to the release it was given for: when the server's
// preview changes the places given up, it has to be given again.
export function RegistrationChangeDialog({
  isOpen,
  isCancellation = false,
  summary,
  isApprovalRequired = false,
  isApprovalNewlyRequired = false,
  hasFinancialImpact = false,
  isHealthChanged = false,
  release,
  added,
  errorMessage,
  isStale = false,
  staleTitle = "Přihláška se mezitím změnila. Načtěte ji znovu a změnu potvrďte.",
  blocked,
  isSubmitting = false,
  onOpenChange,
  onConfirm,
  onReload,
  audience = "participant",
}: RegistrationChangeDialogProps) {
  const copy = CHANGE_COPY[audience]
  const releaseKey = release ? `${release.lostTerm}→${release.targetTerm}` : ""
  const [consent, setConsent] = useState({ key: releaseKey, isGiven: release?.isGiven ?? false })
  const isReleaseConsentGiven = consent.key === releaseKey && consent.isGiven
  const isRequest = isApprovalRequired || isApprovalNewlyRequired
  const healthNow = isHealthChanged ? " Zdravotní omezení se uloží hned, bez schválení." : ""
  const confirmLabel = isRequest
    ? "Odeslat žádost o schválení"
    : isCancellation
      ? "Potvrdit odhlášení"
      : "Potvrdit změnu"

  return (
    <Dialog
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-dvh overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{isCancellation ? "Odhlášení" : "Kontrola změn přihlášky"}</DialogTitle>
          <DialogDescription className="sr-only">
            Původní a navržené údaje, dotčené termíny a změna ceny účasti a salda.
          </DialogDescription>
        </DialogHeader>

        {/* min-w-0: a grid item otherwise grows to its widest table and overflows the dialog. */}
        <div className="min-w-0 space-y-4">
          {isStale ? (
            <Notice
              tone="error"
              title={staleTitle}
            />
          ) : null}

          {blocked ? (
            <Notice
              tone="warning"
              title={blocked.title}
            />
          ) : null}

          {errorMessage ? <FormError message={errorMessage} /> : null}

          {isApprovalNewlyRequired ? (
            <Notice
              tone="info"
              title={`Mezitím začalo platit schvalování změn. Změnu můžete odeslat jen jako žádost.${healthNow}`}
            />
          ) : isApprovalRequired ? (
            <Notice
              tone="info"
              title={`Změnu musí schválit organizátor. Do té doby platí současná přihláška.${healthNow}`}
            />
          ) : null}

          <ChangeSummary {...summary} />

          {hasFinancialImpact ? (
            <Notice
              tone="info"
              title={copy.financialImpact}
            />
          ) : null}

          {added ? (
            <Notice
              tone="info"
              title={copy.addedTerms(added.labels, added.price)}
            />
          ) : null}

          {audience === "organizer" ? (
            <Notice
              tone="info"
              title={ORGANIZER_MAIL_NOTICE}
            />
          ) : null}

          {release ? (
            <ReleaseNotice
              {...release}
              isGiven={isReleaseConsentGiven}
              onGivenChange={(isGiven) => setConsent({ key: releaseKey, isGiven })}
            />
          ) : null}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
            >
              Zpět k úpravám
            </Button>
          </DialogClose>
          {isStale ? (
            <Button
              type="button"
              onClick={onReload}
            >
              <IconRefresh />
              Načíst přihlášku znovu
            </Button>
          ) : blocked ? (
            blocked.action
          ) : (
            <PendingButton
              type="button"
              variant={isCancellation && !isRequest ? "destructive" : "default"}
              isPending={isSubmitting}
              disabled={release ? !isReleaseConsentGiven : false}
              onClick={() => onConfirm?.(isReleaseConsentGiven)}
            >
              {confirmLabel}
            </PendingButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ReleaseNotice({
  targetTerm,
  lostTerm,
  isGiven,
  onGivenChange,
}: ReleaseConsent & { onGivenChange: (isGiven: boolean) => void }) {
  return (
    <div className="space-y-3">
      <Notice
        tone="warning"
        title={`Přesunem přijdete o potvrzené místo v termínu ${lostTerm}. O účasti v termínu ${targetTerm} rozhodne organizátor.`}
      />
      <Field orientation="horizontal">
        <Checkbox
          id="release-consent"
          checked={isGiven}
          onCheckedChange={(checked) => onGivenChange(checked === true)}
        />
        <FieldLabel htmlFor="release-consent">
          Souhlasím, že přijdu o potvrzené místo v termínu {lostTerm}.
        </FieldLabel>
      </Field>
    </div>
  )
}
