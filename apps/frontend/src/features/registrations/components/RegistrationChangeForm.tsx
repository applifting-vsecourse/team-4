import { useState, type ReactNode } from "react"

import { SECTIONS } from "@/app/routes"
import { FormError } from "@/components/FormError"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { type TermParticipation } from "@/lib/participation"

import type { FormQuestion } from "@/features/registrations/api/questionSchemas"
import {
  type Gender,
  type GenderAnswer,
  type RegistrationNeeds,
} from "@/features/registrations/api/registrationSchemas"
import { ChangeContactCard } from "@/features/registrations/components/ChangeContactCard"
import { ChangeTermsCard } from "@/features/registrations/components/ChangeTermsCard"
import { PartLinks } from "@/features/registrations/components/PartLinks"
import {
  QuestionAnswersFields,
  type AnswerValues,
} from "@/features/registrations/components/QuestionAnswersFields"
import { RegistrationNeedsFields } from "@/features/registrations/components/RegistrationNeedsFields"
import { CHANGE_COPY, type ChangeAudience } from "@/features/registrations/lib/changeCopy"
import { CHANGE_PART_CLASS, focusFirstInvalid } from "@/features/registrations/lib/changeForm"
import {
  hasAdjacentTerms,
  type RegistrationNeedsErrors,
} from "@/features/registrations/lib/registrationNeeds"

export type ContactValues = {
  firstName: string
  lastName: string
  email: string
  phone: string
  /** Voluntary answer for accommodation; null is "not answered". */
  gender: Gender | null
  /** Own words for "Jiná odpověď"; null when none. */
  genderOther: string | null
}

/**
 * A term of the event in the one list of terms. A held term is preselected and
 * carries its participation; unticking it cancels it. Another term is ticked to
 * add it next to the held ones.
 */
export type FormTerm = {
  id: string
  label: string
  startDate: string
  endDate: string
  /** Already formatted, e.g. "20. 11. – 22. 11. 2026 · 2 400 Kč". */
  details: string
  /** The participation in a held term; null for a term the registration does not hold. */
  status: TermParticipation | null
}

export type ContactErrors = Partial<Record<"firstName" | "lastName" | "phone", string>>

export type RegistrationChangeFormProps = {
  contact: ContactValues
  /** Every term of the event, by start. */
  terms: FormTerm[]
  /** Transport, diet and health, for the whole registration. */
  needs: RegistrationNeeds
  /** Fields are uncontrolled; these report every edit to the page that owns the state. */
  onContactChange?: (field: "firstName" | "lastName" | "phone", value: string) => void
  onGenderChange?: (answer: GenderAnswer) => void
  onNeedsChange?: (needs: RegistrationNeeds) => void
  /** Reports every term that is ticked after each edit. */
  onSelectedTermsChange?: (termIds: string[]) => void
  /** Opens the review; false when a field must be fixed first, which is then focused. */
  onReview?: () => boolean
  onCancel?: () => void
  accommodationContent?: ReactNode
  errors?: ContactErrors
  needsErrors?: RegistrationNeedsErrors
  /** Shown above the buttons, e.g. "Nic jste nezměnili". */
  errorMessage?: string
  /** The organizer's categorical questions, in form order. */
  questions?: FormQuestion[]
  /** The answers given now, by question; the form starts on them. */
  answers?: AnswerValues
  onAnswersChange?: (answers: AnswerValues) => void
  /** A message by question id, e.g. a required one still unanswered. */
  answerErrors?: Partial<Record<string, string>>
  /** Rooms are split by gender, so an answer is needed ("Nechci uvést" counts). */
  isGenderRequired?: boolean
  /** E.g. a required gender answer still missing. */
  genderError?: string
  /** Who edits: the sentences speak to the participant or to the organizer. */
  audience?: ChangeAudience
}

// Personal and contact data in the scope of the registration form, one list of
// the event's terms (held ones preselected: untick to cancel, tick another to
// add it), and transport, diet and health. "Zkontrolovat změny" opens
// the review. Every value is passed in.
export function RegistrationChangeForm({
  contact,
  terms,
  needs,
  onContactChange,
  onGenderChange,
  onNeedsChange,
  onSelectedTermsChange,
  onReview,
  onCancel,
  accommodationContent,
  errors = {},
  needsErrors,
  errorMessage,
  questions = [],
  answers: initialAnswers = {},
  onAnswersChange,
  answerErrors,
  isGenderRequired = false,
  genderError,
  audience = "participant",
}: RegistrationChangeFormProps) {
  const copy = CHANGE_COPY[audience]
  const [answers, setAnswers] = useState<AnswerValues>(initialAnswers)
  const chooseAnswers = (next: AnswerValues) => {
    setAnswers(next)
    onAnswersChange?.(next)
  }
  const [selected, setSelected] = useState<string[]>(() =>
    terms.filter((term) => term.status !== null).map((term) => term.id),
  )
  const toggle = (termId: string, isSelected: boolean) => {
    const next = isSelected ? [...selected, termId] : selected.filter((id) => id !== termId)
    setSelected(next)
    onSelectedTermsChange?.(next)
  }

  return (
    <form
      noValidate
      aria-label="Úprava přihlášky"
      className="space-y-4 pb-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (onReview?.() !== false) return
        focusFirstInvalid(event.currentTarget)
      }}
    >
      {audience === "participant" ? <PartLinks hasQuestions={questions.length > 0} /> : null}

      <ChangeContactCard
        contact={contact}
        errors={errors}
        onContactChange={onContactChange}
        onGenderChange={onGenderChange}
        isGenderRequired={isGenderRequired}
        genderError={genderError}
      />

      {questions.length > 0 ? (
        <Card
          id={SECTIONS.changeQuestions}
          className={CHANGE_PART_CLASS}
        >
          <CardHeader>
            <CardTitle>Otázky pořadatele</CardTitle>
          </CardHeader>
          <CardContent>
            <QuestionAnswersFields
              idPrefix="change-answer"
              questions={questions}
              value={answers}
              onChange={chooseAnswers}
              errors={answerErrors}
            />
          </CardContent>
        </Card>
      ) : null}

      <ChangeTermsCard
        terms={terms}
        selected={selected}
        onToggle={toggle}
        copy={copy}
      />

      <Card
        id={SECTIONS.changeAccommodation}
        className={CHANGE_PART_CLASS}
      >
        <CardHeader>
          <CardTitle>Ubytování a spolubydlící</CardTitle>
        </CardHeader>
        <CardContent>{accommodationContent}</CardContent>
      </Card>

      <Card
        id={SECTIONS.changeNeeds}
        className={CHANGE_PART_CLASS}
      >
        <CardHeader>
          <CardTitle>Doprava, strava a zdraví</CardTitle>
        </CardHeader>
        <CardContent>
          <RegistrationNeedsFields
            defaultValue={needs}
            onChange={onNeedsChange}
            errors={needsErrors}
            hasAdjacentTerms={hasAdjacentTerms(terms.filter((term) => selected.includes(term.id)))}
          />
        </CardContent>
      </Card>

      {errorMessage ? <FormError message={errorMessage} /> : null}

      <div className="sticky bottom-0 z-30 -mx-4 flex flex-wrap justify-end gap-2 bg-background/95 px-4 py-3 backdrop-blur supports-backdrop-filter:bg-background/80 sm:-mx-6 sm:px-6">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
        >
          Zpět bez uložení
        </Button>
        <Button type="submit">Zkontrolovat změny</Button>
      </div>
    </form>
  )
}
