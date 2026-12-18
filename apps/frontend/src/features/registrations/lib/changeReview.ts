import { formatCzk } from "@/lib/money"

import {
  type ChangePreview,
  type ChangeProposal,
} from "@/features/registrations/api/registrationChangeSchemas"
import type { Roommate } from "@/features/registrations/api/roommateWishSchemas"
import { toSummaryProps, type HeldTerm } from "@/features/registrations/lib/changeSummary"
import type { ChangedValue } from "@/features/registrations/lib/changeSummaryTypes"

/**
 * The move gives up a confirmed place for a term the organizer has not decided
 * yet; it needs the participant's explicit consent.
 */
export type ReleaseConsent = {
  /** The new terms, e.g. "Turnus 3". */
  targetTerm: string
  /** The confirmed terms the participant gives up, e.g. "Turnus 1, Turnus 2". */
  lostTerm: string
  /** Initial state of the consent checkbox. */
  isGiven?: boolean
}

export const QUESTIONS_CHANGED =
  "Pořadatel mezitím změnil otázky přihlášky. Načtěte ji znovu a odpovědi zkontrolujte."

/** Only the roommates change: no server preview is needed. */
export function isRoommateOnlyProposal(
  proposal: ChangeProposal,
  roommateRegistrationIds: string[] | undefined,
) {
  return (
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
  )
}

/** The roommates before and after, as one row of the change summary. */
export function roommateChange(original: Roommate[], proposed: Roommate[]): ChangedValue {
  const names = (people: Roommate[]) => people.map((person) => person.name).join(", ") || "Nikdo"
  return { label: "Spolubydlící", original: names(original), proposed: names(proposed) }
}

/** What the review dialog shows for the server's preview of a change. */
export function toChangeReview(
  preview: ChangePreview,
  heldTerms: HeldTerm[] | undefined,
  roommateValue: ChangedValue | null,
) {
  const summary = toSummaryProps(preview.summary, heldTerms)
  if (roommateValue) summary.values = [...(summary.values ?? []), roommateValue]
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

  return {
    summary,
    isCancellation: preview.kinds.every((kind) => kind.startsWith("cancel")),
    release,
    added:
      added.length > 0
        ? {
            labels: added.map((term) => term.label).join(", "),
            price: formatCzk(added.reduce((sum, term) => sum + term.priceMinor, 0)),
          }
        : undefined,
    hasFinancialImpact:
      preview.summary.terms.some((term) => term.original !== term.proposed) &&
      preview.kinds.some((kind) => kind !== "data" && kind !== "add_terms"),
  }
}
