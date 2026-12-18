import { useEffect, useState } from "react"

import {
  type ChangePreview,
  type ChangeProposal,
  type RegistrationChange,
} from "@/features/registrations/api/registrationChangeSchemas"
import type { Roommate } from "@/features/registrations/api/roommateWishSchemas"
import { ChangePreviewPending } from "@/features/registrations/components/ChangeReviewDialog/ChangePreviewPending"
import { RegistrationChangeDialog } from "@/features/registrations/components/ChangeReviewDialog/RegistrationChangeDialog"
import {
  PENDING_REQUEST,
  PendingRequestLink,
} from "@/features/registrations/components/PendingRequestLink"
import {
  usePreviewChange,
  useSubmitChange,
  type ChangeTarget,
} from "@/features/registrations/hooks/useRegistrationChange"
import { describeChangeError, type ChangeError } from "@/features/registrations/lib/changeErrors"
import {
  isRoommateOnlyProposal,
  QUESTIONS_CHANGED,
  roommateChange,
  toChangeReview,
} from "@/features/registrations/lib/changeReview"
import { type HeldTerm } from "@/features/registrations/lib/changeSummary"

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
  const isRoommateOnly = isRoommateOnlyProposal(proposal, roommateRegistrationIds)
  const audience = target.kind === "own" ? "participant" : "organizer"
  const close = (isOpen: boolean) => (isOpen ? undefined : onClose())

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

  const roommateValue =
    roommateRegistrationIds !== undefined
      ? roommateChange(originalRoommates, proposedRoommates)
      : null
  const expectedRoommates =
    target.kind === "managed" && roommateRegistrationIds !== undefined
      ? { expectedRoommateRegistrationIds: expectedRoommateRegistrationIds ?? [] }
      : {}

  if (isRoommateOnly) {
    const submitRoommates = () => {
      setError(null)
      submitChange.mutate(
        {
          ...proposal,
          expectedVersion: openedVersion,
          expectsApproval: false,
          roommateRegistrationIds,
          ...expectedRoommates,
        },
        { onSuccess: onDone, onError: (failure) => setError(describeChangeError(failure)) },
      )
    }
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
        onOpenChange={close}
        onConfirm={submitRoommates}
        audience={audience}
      />
    )
  }

  if (!preview) {
    return (
      <ChangePreviewPending
        target={target}
        previewError={previewChange.isError ? describeChangeError(previewChange.error) : null}
        onClose={onClose}
        onReload={onReload}
        onRetry={() => requestPreview(proposal, { onSuccess: setPreview })}
      />
    )
  }

  const review = toChangeReview(preview, heldTerms, roommateValue)
  const confirm = (isReleaseAccepted: boolean) => {
    setError(null)
    submitChange.mutate(
      {
        ...proposal,
        moves: proposal.moves.map((move) => ({ ...move, acceptRelease: isReleaseAccepted })),
        expectedVersion: openedVersion,
        expectsApproval: preview.requiresApproval,
        ...(roommateRegistrationIds === undefined ? {} : { roommateRegistrationIds }),
        ...expectedRoommates,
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
      isCancellation={review.isCancellation}
      summary={review.summary}
      isApprovalRequired={preview.requiresApproval && !isApprovalNewlyRequired}
      isApprovalNewlyRequired={preview.requiresApproval && isApprovalNewlyRequired}
      hasFinancialImpact={review.hasFinancialImpact}
      isHealthChanged={preview.summary.health !== null}
      release={review.release}
      added={review.added}
      errorMessage={error?.kind === "message" ? error.message : undefined}
      isStale={stale !== null}
      staleTitle={stale === "questions" ? QUESTIONS_CHANGED : undefined}
      blocked={
        isPending
          ? { title: PENDING_REQUEST[target.kind], action: <PendingRequestLink target={target} /> }
          : undefined
      }
      isSubmitting={submitChange.isPending}
      onOpenChange={close}
      onConfirm={confirm}
      onReload={onReload}
      audience={audience}
    />
  )
}
