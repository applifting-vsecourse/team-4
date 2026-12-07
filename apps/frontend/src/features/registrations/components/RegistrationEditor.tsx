import { useEffect, useMemo, useState, type ReactNode } from "react"
import { IconRefresh } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"

import { Notice } from "@/components/Notice"
import { Button } from "@/components/ui/button"
import { formatCalendarRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type AvailableTerm } from "@/features/registrations/api/participantRegistrationSchemas"
import { type FormQuestion } from "@/features/registrations/api/questionSchemas"
import {
  type ChangeProposal,
  type RegistrationChange,
} from "@/features/registrations/api/registrationChangeSchemas"
import { type RegistrationNeeds } from "@/features/registrations/api/registrationSchemas"
import {
  organizerRoommateWishesQueryOptions,
  roommateWishesQueryOptions,
} from "@/features/registrations/api/roommateWishQueryOptions"
import { ChangeReviewDialog } from "@/features/registrations/components/ChangeReviewDialog"
import {
  missingAnswers,
  type AnswerValues,
} from "@/features/registrations/components/QuestionAnswersFields"
import {
  RegistrationChangeForm,
  type ContactErrors,
  type ContactValues,
  type FormTerm,
} from "@/features/registrations/components/RegistrationChangeForm"
import { GENDER_REQUIRED } from "@/features/registrations/components/RegistrationForm"
import { type ChangeTarget } from "@/features/registrations/hooks/useRegistrationChange"
import {
  buildProposal,
  changesTerms,
  validateContact,
  type EditState,
} from "@/features/registrations/lib/changeProposal"
import { type HeldTerm } from "@/features/registrations/lib/changeSummary"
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
  const canEditRoommates = registration.terms.some((term) => term.status === "confirmed")
  const ownRoommateQuery = useQuery({
    ...roommateWishesQueryOptions(registration.id),
    enabled: target.kind === "own" && canEditRoommates,
  })
  const organizerRoommateQuery = useQuery({
    ...organizerRoommateWishesQueryOptions(
      target.kind === "managed" ? target.organizationId : "",
      target.kind === "managed" ? target.eventId : "",
      registration.id,
    ),
    enabled: target.kind === "managed" && canEditRoommates,
  })
  const roommateQuery = target.kind === "own" ? ownRoommateQuery : organizerRoommateQuery
  const [roommateIds, setRoommateIds] = useState<string[]>()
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
  const savedRoommateIds = roommateQuery.data?.wishes.map((person) => person.registrationId) ?? []
  const selectedRoommateIds = roommateIds ?? savedRoommateIds
  const hasRoommateChanges =
    roommateQuery.data !== undefined &&
    (savedRoommateIds.length !== selectedRoommateIds.length ||
      savedRoommateIds.some((id) => !selectedRoommateIds.includes(id)))
  const hasUnsavedChanges =
    buildProposal({ ...contact, needs, heldTermIds, answers: currentAnswers }, state) !== null ||
    hasRoommateChanges
  useEffect(() => {
    onDirtyChange?.(hasUnsavedChanges)
    if (!hasUnsavedChanges) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [hasUnsavedChanges, onDirtyChange])

  // Every term of the event in one list by start; the held ones carry their participation.
  const formTerms = useMemo<FormTerm[]>(() => {
    const held = new Map(active.map((term) => [term.termId, term]))
    const all = [
      ...availableTerms,
      ...active.filter((own) => !availableTerms.some((other) => other.termId === own.termId)),
    ].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.termId.localeCompare(b.termId))
    return all.map((term) => ({
      id: term.termId,
      label: term.label,
      startDate: term.startDate,
      endDate: term.endDate,
      details: `${formatCalendarRange(term.startDate, term.endDate)} · ${formatCzk(held.get(term.termId)?.priceMinor ?? term.priceMinor)}`,
      status: held.get(term.termId)?.status ?? null,
    }))
  }, [active, availableTerms])

  // Answered before the rule, or never: asked for before other changes.
  const isGenderMissing = registration.isGenderRequired && contact.gender === null

  /** False when something must be fixed first; the form then focuses it. */
  const review = (): boolean => {
    const contactErrors = validateContact(state)
    const invalidNeeds = validateNeeds(state.needs)
    const next = buildProposal({ ...contact, needs, heldTermIds, answers: currentAnswers }, state)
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
    if (!next && !hasRoommateChanges) {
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
      {isChangedMeanwhile ? (
        <Notice
          tone="warning"
          title="Přihláška se mezitím změnila"
        >
          <p>
            Změny z tohoto formuláře by ji přepsaly, a proto je nejde uložit. Po načtení se formulář
            otevře znovu s aktuálními údaji.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReload}
          >
            <IconRefresh aria-hidden />
            Načíst přihlášku znovu
          </Button>
        </Notice>
      ) : null}
      {registration.missingAnswers.length > 0 || isGenderMissing ? (
        <Notice
          tone="warning"
          title="Přihláška potřebuje doplnit odpověď"
        >
          {isGenderMissing
            ? "Pokoje se dělí podle pohlaví, vyberte ho v části Osobní údaje. "
            : null}
          {registration.missingAnswers.length > 0
            ? "Odpovězte na povinnou otázku v části Otázky pořadatele. "
            : null}
          Bez odpovědi nelze přidat ani nahradit termín. Údaje lze opravit a termíny odhlásit i bez
          ní.
        </Notice>
      ) : null}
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
          selectedIds: selectedRoommateIds,
          onSelectedIdsChange: setRoommateIds,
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
          roommateRegistrationIds={hasRoommateChanges ? selectedRoommateIds : undefined}
          expectedRoommateRegistrationIds={
            target.kind === "managed" && hasRoommateChanges ? savedRoommateIds : undefined
          }
          originalRoommates={roommateQuery.data?.wishes ?? []}
          proposedRoommates={
            roommateQuery.data
              ? [...roommateQuery.data.wishes, ...roommateQuery.data.candidates]
                  .filter(
                    (person, index, list) =>
                      list.findIndex((other) => other.registrationId === person.registrationId) ===
                      index,
                  )
                  .filter((person) => selectedRoommateIds.includes(person.registrationId))
              : []
          }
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
