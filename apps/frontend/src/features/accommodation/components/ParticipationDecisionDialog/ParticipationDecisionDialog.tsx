import { useState } from "react"
import { toast } from "sonner"

import { PremiumOffer } from "@/components/PremiumOffer"
import { readApiError, type ApiErrorCode } from "@/lib/apiError"

import { TermDecisionDialog } from "@/features/accommodation/components/ParticipationDecisionDialog/TermDecisionDialog"
import { useAttributeLabels } from "@/features/accommodation/hooks/useAttributeLabels"
import { useDecideParticipation } from "@/features/accommodation/hooks/useDecideParticipation"
import { type ParticipationDecisionTarget } from "@/features/accommodation/lib/decisionTargets"

/** The refusals the server explains in its message; the decision was not saved. */
const REFUSALS: ApiErrorCode[] = [
  "no_capacity",
  "incompatible_rooms",
  "not_undecided",
  "already_waitlisted",
  "term_changed",
  "answer_changed",
  "determination_not_needed",
  "no_hard_attribute",
  "registration_unavailable",
  "free_participant_limit",
]

type ParticipationDecisionDialogProps = {
  organizationId: string
  eventId: string
  target: ParticipationDecisionTarget
  onClose: () => void
  /** Also reloaded after the decision, e.g. the registration detail. */
  invalidate?: readonly unknown[]
}

// Confirm or waitlist one person in one term, from a row of the order or the
// registration detail. The key is one per dialog, so a double click or a retry
// after a lost response saves nothing twice.
export function ParticipationDecisionDialog({
  organizationId,
  eventId,
  target,
  onClose,
  invalidate,
}: ParticipationDecisionDialogProps) {
  const labels = useAttributeLabels(organizationId, eventId)
  const decide = useDecideParticipation(
    organizationId,
    eventId,
    target.termId,
    target.registrationId,
    invalidate,
  )
  const [submissionKey] = useState(() => crypto.randomUUID())
  const { determination } = target
  const label = (value: string) =>
    determination ? labels.value(determination.hardAttribute.attribute, value) : value
  const codeOf = new Map(
    (determination?.hardAttribute.determiningValues ?? []).map((value) => [label(value), value]),
  )

  const error = decide.isError ? readApiError(decide.error) : null
  const isRefused = error?.code != null && REFUSALS.includes(error.code) && error.message !== null

  return (
    <TermDecisionDialog
      isOpen
      decision={target.decision}
      person={target.person}
      term={target.term}
      rejectedReason={isRefused ? (error?.message ?? undefined) : undefined}
      rejectedAction={
        error?.code === "free_participant_limit" ? (
          <PremiumOffer limit="confirmed_participants" />
        ) : undefined
      }
      saveError={
        error && !isRefused
          ? "Stav účasti ani platby se nezměnily. Zkuste to prosím znovu."
          : undefined
      }
      determination={
        determination
          ? {
              answer: labels.value(determination.hardAttribute.attribute, determination.answer),
              values: determination.hardAttribute.determiningValues.map(label),
            }
          : undefined
      }
      isSaving={decide.isPending}
      onOpenChange={(isOpen) => (isOpen ? undefined : onClose())}
      onSubmit={(entry) =>
        decide.mutate(
          {
            decision: target.decision,
            submissionKey,
            determination:
              entry && determination
                ? {
                    value: codeOf.get(entry.value) ?? entry.value,
                    reason: entry.reason,
                    answer: determination.answer,
                  }
                : undefined,
          },
          {
            onSuccess: () => {
              toast.success(
                target.decision === "confirm"
                  ? "Účast byla potvrzena."
                  : "Osoba byla zařazena mezi náhradníky.",
              )
              onClose()
            },
          },
        )
      }
    />
  )
}
