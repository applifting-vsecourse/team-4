import { useMemo, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { Notice } from "@/components/Notice"
import { formatCalendarRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type AvailableTerm } from "@/features/registrations/api/participantRegistrationSchemas"
import { type FormQuestion } from "@/features/registrations/api/questionSchemas"
import {
  type ChangeProposal,
  type RegistrationChange,
} from "@/features/registrations/api/registrationChangeSchemas"
import { type RegistrationNeeds } from "@/features/registrations/api/registrationSchemas"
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
  isCancellationOnly,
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
  /** The participant's own registration (F35-2a) or the organizer's managed one (F10-1). */
  target: ChangeTarget
  registration: EditableRegistration
  /** Under the gender answer, e.g. the roommate wishes. */
  accommodationContent?: ReactNode
  /** The registration changed meanwhile and must be loaded again. */
  onReload: () => void
  /** Leaves the form: "Zrušit" without a result, or after a saved change. */
  onLeave: (result?: { outcome: "applied" | "requested"; change: RegistrationChange }) => void
}

/** The one confirmation of a saved change, on either side. */
const SAVED = {
  own: {
    applied: "Změna je uložená.",
    requested: "Žádost o změnu čeká na schválení organizátora.",
  },
  managed: {
    applied: "Přihláška je upravená. Účastník dostane e-mail se shrnutím změny.",
    requested: "Přihláška je upravená.",
  },
} as const

const NOTHING_CHANGED = {
  own: "Nic jste nezměnili. Upravte údaje nebo pohlaví pro ubytování, přidejte termín nebo se z termínu odhlaste.",
  managed:
    "Nic se nezměnilo. Upravte údaje nebo pohlaví pro ubytování, přidejte termín nebo účastníka z termínu odhlaste.",
} as const

// Úprava přihlášky (F35-2a, F10-1): personal and contact data in the scope of
// the registration form (never the e-mail), one list of the event's terms to
// add, replace or cancel (F35-2c), the answers to the organizer's questions
// (#485), and transport, diet and health (F63). The same form and review for
// the participant and for the organizer; only the endpoints and the voice of
// the sentences differ.
export function RegistrationEditor({
  target,
  registration,
  accommodationContent,
  onReload,
  onLeave,
}: RegistrationEditorProps) {
  const { contact, needs, terms, availableTerms, questions } = registration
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
      details: `${formatCalendarRange(term.startDate, term.endDate)} · ${formatCzk(held.get(term.termId)?.priceMinor ?? term.priceMinor)}`,
      status: held.get(term.termId)?.status ?? null,
    }))
  }, [active, availableTerms])

  // Answered before the rule, or never: asked for before other changes.
  const isGenderMissing = registration.isGenderRequired && contact.gender === null

  const review = () => {
    const contactErrors = validateContact(state)
    const invalidNeeds = validateNeeds(state.needs)
    const next = buildProposal({ ...contact, needs, heldTermIds, answers: currentAnswers }, state)
    // A required question comes first, also one added after the registration,
    // except for a cancellation alone, which is always possible (#485).
    const unanswered =
      next && isCancellationOnly(next)
        ? {}
        : Object.fromEntries(
            missingAnswers(questions, state.answers).map((question) => [
              question.id,
              "Vyberte odpověď.",
            ]),
          )
    setErrors(contactErrors)
    setNeedsErrors(invalidNeeds)
    // Rooms are split by gender: it needs an answer, except to cancel alone.
    const missingGender =
      registration.isGenderRequired && state.gender === null && !(next && isCancellationOnly(next))
        ? GENDER_REQUIRED
        : undefined
    setAnswerErrors(unanswered)
    setGenderError(missingGender)
    if (
      Object.keys(contactErrors).length +
        Object.keys(invalidNeeds).length +
        Object.keys(unanswered).length >
        0 ||
      missingGender
    ) {
      setMessage(undefined)
      return
    }
    if (!next) {
      setMessage(NOTHING_CHANGED[target.kind])
      return
    }
    setMessage(undefined)
    // Against the questions shown: changed meanwhile, the server refuses it.
    setProposal({ ...next, questionsVersion: registration.questionsVersion })
  }

  return (
    <>
      {registration.missingAnswers.length > 0 || isGenderMissing ? (
        <Notice
          tone="warning"
          title="Přihláška potřebuje doplnit odpověď"
        >
          {isGenderMissing ? "Pokoje se dělí podle pohlaví, vyberte ho v části Ubytování. " : null}
          {registration.missingAnswers.length > 0
            ? "Odpovězte na povinnou otázku v části Otázky pořadatele. "
            : null}
          Do té doby lze přihlášku jen odhlásit, jiné změny uložit nelze.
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
        accommodationContent={accommodationContent}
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
          heldTerms={active}
          onClose={() => setProposal(null)}
          onDone={(result) => {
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
