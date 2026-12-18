import { useMemo, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { type AvailableTerm } from "@/features/registrations/api/participantRegistrationSchemas"
import { type FormQuestion } from "@/features/registrations/api/questionSchemas"
import {
  type ChangeProposal,
  type RegistrationChange,
} from "@/features/registrations/api/registrationChangeSchemas"
import { type RegistrationNeeds } from "@/features/registrations/api/registrationSchemas"
import { ChangeReviewDialog } from "@/features/registrations/components/ChangeReviewDialog/ChangeReviewDialog"
import { missingAnswers } from "@/features/registrations/components/QuestionAnswersFields"
import {
  RegistrationChangeForm,
  type ContactValues,
} from "@/features/registrations/components/RegistrationEditor/RegistrationChangeForm"
import { RegistrationEditorNotices } from "@/features/registrations/components/RegistrationEditor/RegistrationEditorNotices"
import { useLeaveWarning } from "@/features/registrations/hooks/useLeaveWarning"
import { type ChangeTarget } from "@/features/registrations/hooks/useRegistrationChange"
import { useRoommateDraft } from "@/features/registrations/hooks/useRoommateDraft"
import { toFormTerms } from "@/features/registrations/lib/changeForm"
import {
  buildProposal,
  changesTerms,
  validateContact,
  type ContactErrors,
  type EditState,
} from "@/features/registrations/lib/changeProposal"
import { type HeldTerm } from "@/features/registrations/lib/changeSummary"
import { GENDER_REQUIRED } from "@/features/registrations/lib/gender"
import { type AnswerValues } from "@/features/registrations/lib/questionAnswers"
import {
  validateNeeds,
  type RegistrationNeedsErrors,
} from "@/features/registrations/lib/registrationNeeds"

/** The registration as the editor reads it, from either side's detail. */
export type EditableRegistration = {
  id: string
  /** The registration's version; the change is checked against the one opened. */
  version: number
  contact: ContactValues
  needs: RegistrationNeeds
  /** Every term of the registration, released ones included. */
  terms: HeldTerm[]
  /** Every term of the event with today's price. */
  availableTerms: AvailableTerm[]
  questions: FormQuestion[]
  answers: { questionId: string; optionId: string }[]
  questionsVersion: string
  isGenderRequired: boolean
  /** Required questions without an answer. */
  missingAnswers: string[]
}

type RegistrationEditorProps = {
  /** The participant's own registration or the organizer's managed one. */
  target: ChangeTarget
  registration: EditableRegistration
  /** Content within the accommodation and roommates section. */
  accommodationContent?: (draft: {
    selectedIds: string[]
    onSelectedIdsChange: (ids: string[]) => void
  }) => ReactNode
  /**
   * Why nothing can be saved now, with the way out, e.g. a participant's
   * request to decide first. The form and its values stay.
   */
  blocker?: ReactNode
  /** The registration changed meanwhile and must be loaded again. */
  onReload: () => void
  onDirtyChange?: (isDirty: boolean) => void
  /** Leaves the form: "Zrušit" without a result, or after a saved change. */
  onLeave: (result?: {
    outcome: "applied" | "requested" | "roommates_applied"
    change?: RegistrationChange
  }) => void
}

/** The one confirmation of a saved change, on either side. */
const SAVED = {
  own: {
    applied: "Změna je uložená.",
    requested: "Žádost o změnu čeká na schválení organizátora.",
    roommates_applied: "Přání na spolubydlící je uložené.",
  },
  managed: {
    applied: "Přihláška je upravená. Účastník dostane e-mail se shrnutím změny.",
    requested: "Přihláška je upravená.",
    roommates_applied: "Přání na spolubydlící je uložené.",
  },
} as const

/** A blocker is shown above the form; the review points back to it. */
const BLOCKED = {
  own: "Změnu teď nelze uložit, důvod je uvedený nahoře.",
  managed: "Změnu teď nelze uložit, důvod je uvedený nahoře.",
} as const

const NOTHING_CHANGED = {
  own: "Nic jste nezměnili. Upravte údaje nebo pohlaví pro ubytování, přidejte termín nebo se z termínu odhlaste.",
  managed:
    "Nic se nezměnilo. Upravte údaje nebo pohlaví pro ubytování, přidejte termín nebo účastníka z termínu odhlaste.",
} as const

// Personal and contact data in the scope of the registration form (never the
// e-mail), one list of the event's terms to add, replace or cancel, the answers
// to the organizer's questions, and transport, diet and health. The same form and review for the
// participant and for the organizer; only the endpoints and the voice of the
// sentences differ.
export function RegistrationEditor({
  target,
  registration: live,
  accommodationContent,
  blocker,
  onReload,
  onDirtyChange,
  onLeave,
}: RegistrationEditorProps) {
  // The registration as opened: the change is worked out against it, so a
  // background update never proposes undoing another person's correction or
  // cancelling the term they added. A newer version is a conflict to reload.
  const [registration] = useState(live)
  const [isSaved, setIsSaved] = useState(false)
  const isChangedMeanwhile = !isSaved && live.version !== registration.version
  const { contact, needs, terms, availableTerms, questions } = registration
  const roommates = useRoommateDraft(
    target,
    registration.id,
    registration.terms.some((term) => term.status === "confirmed"),
  )
  const currentAnswers = useMemo<AnswerValues>(
    () =>
      Object.fromEntries(
        registration.answers.map((answer) => [answer.questionId, answer.optionId]),
      ),
    [registration.answers],
  )
  const active = useMemo(() => terms.filter((term) => term.status !== "cancelled"), [terms])

  const heldTermIds = useMemo(() => active.map((term) => term.termId), [active])
  const initial = useMemo<EditState>(
    () => ({
      firstName: contact.firstName,
      lastName: contact.lastName,
      phone: contact.phone,
      needs,
      gender: contact.gender,
      genderOther: contact.genderOther,
      selectedTermIds: heldTermIds,
      answers: currentAnswers,
    }),
    [contact, needs, heldTermIds, currentAnswers],
  )
  const [state, setState] = useState(initial)
  const [errors, setErrors] = useState<ContactErrors>({})
  const [needsErrors, setNeedsErrors] = useState<RegistrationNeedsErrors>({})
  const [answerErrors, setAnswerErrors] = useState<Partial<Record<string, string>>>({})
  const [genderError, setGenderError] = useState<string>()
  const [message, setMessage] = useState<string>()
  const [proposal, setProposal] = useState<ChangeProposal | null>(null)
  const opened = { ...contact, needs, heldTermIds, answers: currentAnswers }
  useLeaveWarning(
    buildProposal(opened, state) !== null || roommates.hasRoommateChanges,
    onDirtyChange,
  )
  const formTerms = useMemo(() => toFormTerms(active, availableTerms), [active, availableTerms])

  /** False when something must be fixed first; the form then focuses it. */
  const review = (): boolean => {
    const contactErrors = validateContact(state)
    const invalidNeeds = validateNeeds(state.needs)
    const next = buildProposal(opened, state)
    // A term added or replaced is evaluated by the answers: every required one
    // first, also one added after the registration. A correction of the data or
    // a cancellation is saved without an unrelated missing answer.
    const isTermChange = next !== null && changesTerms(next)
    const unanswered = isTermChange
      ? Object.fromEntries(
          missingAnswers(questions, state.answers).map((question) => [
            question.id,
            "Před přidáním nebo náhradou termínu vyberte odpověď.",
          ]),
        )
      : {}
    // Rooms are split by gender, so a new term needs an answer.
    const missingGender =
      isTermChange && registration.isGenderRequired && state.gender === null
        ? GENDER_REQUIRED
        : undefined
    setErrors(contactErrors)
    setNeedsErrors(invalidNeeds)
    setAnswerErrors(unanswered)
    setGenderError(missingGender)
    if (
      Object.keys(contactErrors).length +
        Object.keys(invalidNeeds).length +
        Object.keys(unanswered).length >
        0 ||
      missingGender
    ) {
      setMessage("Opravte zvýrazněné údaje.")
      return false
    }
    if (blocker) {
      setMessage(BLOCKED[target.kind])
      return true
    }
    if (!next && !roommates.hasRoommateChanges) {
      setMessage(NOTHING_CHANGED[target.kind])
      return true
    }
    setMessage(undefined)
    // Against the questions shown: changed meanwhile, the server refuses it.
    setProposal({
      ...(next ?? { moves: [], cancelledTermIds: [] }),
      questionsVersion: registration.questionsVersion,
    })
    return true
  }

  return (
    <>
      {blocker}
      <RegistrationEditorNotices
        isChangedMeanwhile={isChangedMeanwhile}
        onReload={onReload}
        hasMissingAnswers={registration.missingAnswers.length > 0}
        // Answered before the rule, or never: asked for before other changes.
        isGenderMissing={registration.isGenderRequired && contact.gender === null}
      />
      <RegistrationChangeForm
        contact={contact}
        questions={questions}
        answers={currentAnswers}
        answerErrors={answerErrors}
        isGenderRequired={registration.isGenderRequired}
        genderError={genderError}
        onAnswersChange={(answers) => setState((current) => ({ ...current, answers }))}
        terms={formTerms}
        needs={needs}
        errors={errors}
        needsErrors={needsErrors}
        errorMessage={message}
        onContactChange={(field, value) => setState((current) => ({ ...current, [field]: value }))}
        onNeedsChange={(next) => setState((current) => ({ ...current, needs: next }))}
        onGenderChange={(answer) => setState((current) => ({ ...current, ...answer }))}
        accommodationContent={accommodationContent?.({
          selectedIds: roommates.selectedRoommateIds,
          onSelectedIdsChange: roommates.setRoommateIds,
        })}
        onSelectedTermsChange={(selectedTermIds) =>
          setState((current) => ({ ...current, selectedTermIds }))
        }
        onReview={review}
        onCancel={() => onLeave()}
        audience={target.kind === "own" ? "participant" : "organizer"}
      />
      {proposal ? (
        <ChangeReviewDialog
          target={target}
          proposal={proposal}
          openedVersion={registration.version}
          heldTerms={active}
          roommateRegistrationIds={
            roommates.hasRoommateChanges ? roommates.selectedRoommateIds : undefined
          }
          expectedRoommateRegistrationIds={
            target.kind === "managed" && roommates.hasRoommateChanges
              ? roommates.savedRoommateIds
              : undefined
          }
          originalRoommates={roommates.originalRoommates}
          proposedRoommates={roommates.proposedRoommates}
          onClose={() => setProposal(null)}
          onDone={(result) => {
            setIsSaved(true)
            onDirtyChange?.(false)
            toast.success(SAVED[target.kind][result.outcome])
            onLeave(result)
          }}
          onReload={() => {
            setProposal(null)
            onReload()
          }}
        />
      ) : null}
    </>
  )
}
