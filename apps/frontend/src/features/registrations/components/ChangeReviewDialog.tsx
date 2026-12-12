import { useEffect, useState } from "react"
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
import { formatCzk } from "@/lib/money"

import {
  type ChangePreview,
  type ChangeProposal,
  type RegistrationChange,
} from "@/features/registrations/api/registrationChangeSchemas"
import type { Roommate } from "@/features/registrations/api/roommateWishSchemas"
import type { ChangedValue } from "@/features/registrations/components/ChangeSummary/lib/changeSummaryTypes"
import {
  PENDING_REQUEST,
  PendingRequestLink,
} from "@/features/registrations/components/PendingRequestLink"
import { RegistrationChangeDialog } from "@/features/registrations/components/RegistrationChangeDialog"
import type { ReleaseConsent } from "@/features/registrations/components/ReleaseNotice"
import {
  usePreviewChange,
  useSubmitChange,
  type ChangeTarget,
} from "@/features/registrations/hooks/useRegistrationChange"
import { describeChangeError, type ChangeError } from "@/features/registrations/lib/changeErrors"
import { toSummaryProps, type HeldTerm } from "@/features/registrations/lib/changeSummary"

type ChangeReviewDialogProps = {
  /** The participant's own registration or the organizer's managed one. */
  target: ChangeTarget
  proposal: ChangeProposal
  /**
   * The registration version the form was opened on: the change is confirmed
   * against it, so anything saved meanwhile is a conflict, never overwritten.
   */
  openedVersion: number
  /** The terms the registration holds now; the review lists those that stay as well. */
  heldTerms?: HeldTerm[]
  roommateRegistrationIds?: string[]
  expectedRoommateRegistrationIds?: string[]
  originalRoommates?: Roommate[]
  proposedRoommates?: Roommate[]
  /** The review is closed without sending anything. */
  onClose: () => void
  /** The change was made or the request was filed. */
  onDone: (result: {
    outcome: "applied" | "requested" | "roommates_applied"
    change?: RegistrationChange
  }) => void
  /** The registration changed meanwhile and must be loaded again. */
  onReload: () => void
}

const PREVIEW_FAILED = "Kontrolu změn se nepodařilo načíst. Zkuste to prosím znovu."
const QUESTIONS_CHANGED =
  "Pořadatel mezitím změnil otázky přihlášky. Načtěte ji znovu a odpovědi zkontrolujte."

// The review before a change is made: the server works out the original and
// proposed registration, the participant confirms it, and the server checks the
// capacity and the approval threshold again on submit. A result that differs
// from what was confirmed is shown for a new confirmation; nothing is reported
// as success until the server has saved it.
export function ChangeReviewDialog({
  target,
  proposal,
  openedVersion,
  heldTerms,
  roommateRegistrationIds,
  expectedRoommateRegistrationIds,
  originalRoommates = [],
  proposedRoommates = [],
  onClose,
  onDone,
  onReload,
}: ChangeReviewDialogProps) {
  const previewChange = usePreviewChange(target)
  const submitChange = useSubmitChange(target)
  const [preview, setPreview] = useState<ChangePreview | null>(null)
  const [error, setError] = useState<ChangeError | null>(null)
  const [stale, setStale] = useState<"registration" | "questions" | null>(null)
  const [isPending, setIsPending] = useState(false)
  const [isApprovalNewlyRequired, setIsApprovalNewlyRequired] = useState(false)
  const isRoommateOnly =
    roommateRegistrationIds !== undefined &&
    proposal.firstName === undefined &&
    proposal.lastName === undefined &&
    proposal.phone === undefined &&
    proposal.gender === undefined &&
    proposal.genderOther === undefined &&
    proposal.needs === undefined &&
    (proposal.answers?.length ?? 0) === 0 &&
    (proposal.addedTermIds?.length ?? 0) === 0 &&
    proposal.cancelledTermIds.length === 0 &&
    proposal.moves.length === 0

  const { mutate: requestPreview } = previewChange
  useEffect(() => {
    if (isRoommateOnly) return
    requestPreview(proposal, {
      onSuccess: (next) => {
        // Saved by someone else since the form opened: shown, never confirmed.
        if (next.version !== openedVersion) setStale("registration")
        setPreview(next)
      },
    })
  }, [requestPreview, proposal, openedVersion, isRoommateOnly])

  const previewError = previewChange.isError ? describeChangeError(previewChange.error) : null
  // The questions changed since the form opened: only a reload helps.
  const isPreviewOutdated = previewError?.kind === "questions_changed"

  const names = (people: Roommate[]) => people.map((person) => person.name).join(", ") || "Nikdo"
  const roommateValue: ChangedValue | null =
    roommateRegistrationIds !== undefined
      ? {
          label: "Spolubydlící",
          original: names(originalRoommates),
          proposed: names(proposedRoommates),
        }
      : null
  const submitRoommates = () => {
    setError(null)
    submitChange.mutate(
      {
        ...proposal,
        expectedVersion: openedVersion,
        expectsApproval: false,
        roommateRegistrationIds,
        ...(target.kind === "managed"
          ? { expectedRoommateRegistrationIds: expectedRoommateRegistrationIds ?? [] }
          : {}),
      },
      {
        onSuccess: onDone,
        onError: (failure) => setError(describeChangeError(failure)),
      },
    )
  }

  if (isRoommateOnly) {
    return (
      <RegistrationChangeDialog
        isOpen
        summary={{ values: roommateValue ? [roommateValue] : [] }}
        isSubmitting={submitChange.isPending}
        isStale={error?.kind === "stale"}
        onReload={onReload}
        errorMessage={
          error
            ? error.kind === "message"
              ? error.message
              : "Výběr spolubydlících se nepodařilo uložit. Zkontrolujte výběr a zkuste to znovu."
            : undefined
        }
        onOpenChange={(isOpen) => (isOpen ? undefined : onClose())}
        onConfirm={submitRoommates}
        audience={target.kind === "own" ? "participant" : "organizer"}
      />
    )
  }

  if (!preview) {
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
              <Button onClick={() => requestPreview(proposal, { onSuccess: setPreview })}>
                Zkusit znovu
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  const summary = toSummaryProps(preview.summary, heldTerms)
  if (roommateValue) summary.values = [...(summary.values ?? []), roommateValue]
  const isCancellation = preview.kinds.every((kind) => kind.startsWith("cancel"))
  const consentMoves = preview.moves.filter((move) => move.requiresReleaseConsent)
  const labelsOf = (termIds: string[]) =>
    termIds
      .map((termId) => preview.summary.terms.find((term) => term.termId === termId)?.label ?? "")
      .join(", ")
  // One consent covers every confirmed place the change gives up.
  const release: ReleaseConsent | undefined =
    consentMoves.length > 0
      ? {
          targetTerm: labelsOf(consentMoves.map((move) => move.toTermId)),
          lostTerm: labelsOf(consentMoves.map((move) => move.fromTermId)),
        }
      : undefined

  // Terms added next to the current ones, not the targets of a move.
  const added = preview.summary.terms.filter(
    (term) =>
      preview.kinds.includes("add_terms") &&
      term.proposed === "pending" &&
      term.original !== "pending" &&
      !preview.moves.some((move) => move.toTermId === term.termId),
  )

  const confirm = (isReleaseAccepted: boolean) => {
    setError(null)
    submitChange.mutate(
      {
        ...proposal,
        moves: proposal.moves.map((move) => ({ ...move, acceptRelease: isReleaseAccepted })),
        expectedVersion: openedVersion,
        expectsApproval: preview.requiresApproval,
        ...(roommateRegistrationIds === undefined ? {} : { roommateRegistrationIds }),
        ...(target.kind === "managed" && roommateRegistrationIds !== undefined
          ? { expectedRoommateRegistrationIds: expectedRoommateRegistrationIds ?? [] }
          : {}),
      },
      {
        onSuccess: onDone,
        onError: (failure) => {
          const described = describeChangeError(failure)
          if (described.kind === "stale") {
            setStale("registration")
          } else if (described.kind === "questions_changed") {
            setStale("questions")
          } else if (described.kind === "pending") {
            setIsPending(true)
          } else if (described.kind === "approval_changed") {
            setIsApprovalNewlyRequired(described.preview.requiresApproval)
            setPreview(described.preview)
          } else if (described.kind === "release_consent_required") {
            setPreview(described.preview)
          } else {
            setError(described)
          }
        },
      },
    )
  }

  return (
    <RegistrationChangeDialog
      isOpen
      isCancellation={isCancellation}
      summary={summary}
      isApprovalRequired={preview.requiresApproval && !isApprovalNewlyRequired}
      isApprovalNewlyRequired={preview.requiresApproval && isApprovalNewlyRequired}
      hasFinancialImpact={
        preview.summary.terms.some((term) => term.original !== term.proposed) &&
        preview.kinds.some((kind) => kind !== "data" && kind !== "add_terms")
      }
      isHealthChanged={preview.summary.health !== null}
      release={release}
      added={
        added.length > 0
          ? {
              labels: added.map((term) => term.label).join(", "),
              price: formatCzk(added.reduce((sum, term) => sum + term.priceMinor, 0)),
            }
          : undefined
      }
      errorMessage={error?.kind === "message" ? error.message : undefined}
      isStale={stale !== null}
      staleTitle={stale === "questions" ? QUESTIONS_CHANGED : undefined}
      blocked={
        isPending
          ? { title: PENDING_REQUEST[target.kind], action: <PendingRequestLink target={target} /> }
          : undefined
      }
      isSubmitting={submitChange.isPending}
      onOpenChange={(isOpen) => (isOpen ? undefined : onClose())}
      onConfirm={confirm}
      onReload={onReload}
      audience={target.kind === "own" ? "participant" : "organizer"}
    />
  )
}
