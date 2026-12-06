import { useEffect, useState, type ReactNode } from "react"

import { SECTIONS } from "@/app/routes"
import { FormError } from "@/components/FormError"
import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"
import { Notice } from "@/components/Notice"
import { ParticipationBadge } from "@/components/ParticipationBadge"
import { PhoneField } from "@/components/PhoneField"
import { RequiredMark } from "@/components/RequiredMark"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { type TermParticipation } from "@/lib/participation"

import type { FormQuestion } from "@/features/registrations/api/questionSchemas"
import {
  type Gender,
  type GenderAnswer,
  type RegistrationNeeds,
} from "@/features/registrations/api/registrationSchemas"
import { GenderField } from "@/features/registrations/components/GenderField"
import {
  QuestionAnswersFields,
  type AnswerValues,
} from "@/features/registrations/components/QuestionAnswersFields"
import { RegistrationNeedsFields } from "@/features/registrations/components/RegistrationNeedsFields"
import { CHANGE_COPY, type ChangeAudience } from "@/features/registrations/lib/changeCopy"
import {
  hasAdjacentTerms,
  type RegistrationNeedsErrors,
} from "@/features/registrations/lib/registrationNeeds"

export type ContactValues = {
  firstName: string
  lastName: string
  email: string
  phone: string
  /** Voluntary answer for accommodation (F64); null is "not answered". */
  gender: Gender | null
  /** Own words for "Jiná odpověď"; null when none. */
  genderOther: string | null
}

/**
 * A term of the event in the one list of terms (F35-2c). A held term is
 * preselected and carries its participation; unticking it cancels it. Another
 * term is ticked to add it next to the held ones.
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
  /** Transport, diet and health (F63), for the whole registration. */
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
  /** The organizer's categorical questions (#485), in form order. */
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
  /** Who edits: the sentences speak to the participant or to the organizer (F10-1). */
  audience?: ChangeAudience
}

// Moje přihlášky → Detail přihlášky → Úprava přihlášky (F35-2a): personal and
// contact data in the scope of the registration form, one list of the event's
// terms (held ones preselected: untick to cancel, tick another to add it,
// F35-2c), and transport, diet and health (F63).
// "Zkontrolovat změny" opens the review. Every value is passed in.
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
  const [phone, setPhone] = useState(contact.phone)
  const [answers, setAnswers] = useState<AnswerValues>(initialAnswers)
  const chooseAnswers = (next: AnswerValues) => {
    setAnswers(next)
    onAnswersChange?.(next)
  }
  const [gender, setGender] = useState<GenderAnswer>({
    gender: contact.gender,
    genderOther: contact.genderOther,
  })
  const chooseGender = (next: GenderAnswer) => {
    setGender(next)
    onGenderChange?.(next)
  }
  const [selected, setSelected] = useState<string[]>(() =>
    terms.filter((term) => term.status !== null).map((term) => term.id),
  )
  const toggle = (termId: string, isSelected: boolean) => {
    const next = isSelected ? [...selected, termId] : selected.filter((id) => id !== termId)
    setSelected(next)
    onSelectedTermsChange?.(next)
  }
  const isEveryTermHeld = terms.every((term) => term.status !== null)
  // What the selection does, shown as soon as it differs from the held terms;
  // a registration already without terms has nothing left to cancel (F10-1).
  const isEverythingRemoved = selected.length === 0 && terms.some((term) => term.status !== null)

  return (
    <form
      noValidate
      aria-label="Úprava přihlášky"
      className="space-y-4 pb-2"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        if (onReview?.() !== false) return
        // The first invalid field in page order, once the errors are rendered.
        requestAnimationFrame(() => {
          const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]')
          // A radio group is focused on its chosen option, else on its first.
          const field = invalid?.matches('[role="radiogroup"]')
            ? (invalid.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]') ??
              invalid.querySelector<HTMLElement>('[role="radio"]'))
            : invalid
          field?.focus({ preventScroll: true })
          field?.scrollIntoView({ block: "center", behavior: "smooth" })
        })
      }}
    >
      {audience === "participant" ? <PartLinks hasQuestions={questions.length > 0} /> : null}

      <Card
        id={SECTIONS.changeContact}
        className={PART_CLASS}
      >
        <CardHeader>
          <CardTitle>Osobní údaje</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={errors.firstName ? true : undefined}>
                <FieldLabel htmlFor="change-first-name">
                  Jméno <RequiredMark />
                </FieldLabel>
                <Input
                  id="change-first-name"
                  autoComplete="given-name"
                  placeholder="Jan"
                  defaultValue={contact.firstName}
                  aria-required
                  aria-invalid={errors.firstName ? true : undefined}
                  aria-describedby={errors.firstName ? "change-first-name-error" : undefined}
                  onChange={(event) => onContactChange?.("firstName", event.target.value)}
                />
                <FieldError id="change-first-name-error">{errors.firstName}</FieldError>
              </Field>
              <Field data-invalid={errors.lastName ? true : undefined}>
                <FieldLabel htmlFor="change-last-name">
                  Příjmení <RequiredMark />
                </FieldLabel>
                <Input
                  id="change-last-name"
                  autoComplete="family-name"
                  placeholder="Novák"
                  defaultValue={contact.lastName}
                  aria-required
                  aria-invalid={errors.lastName ? true : undefined}
                  aria-describedby={errors.lastName ? "change-last-name-error" : undefined}
                  onChange={(event) => onContactChange?.("lastName", event.target.value)}
                />
                <FieldError id="change-last-name-error">{errors.lastName}</FieldError>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <p className="text-sm font-medium">E-mail přihlášení</p>
                <p className="min-h-9 cursor-not-allowed rounded-md bg-muted px-3 py-2 text-sm">
                  {contact.email}
                </p>
              </Field>
              <Field data-invalid={errors.phone ? true : undefined}>
                <FieldLabel
                  htmlFor="change-phone"
                  className="h-6 items-center"
                >
                  Telefon <RequiredMark />
                </FieldLabel>
                <PhoneField
                  id="change-phone"
                  value={phone}
                  aria-invalid={errors.phone ? true : undefined}
                  aria-describedby={errors.phone ? "change-phone-error" : undefined}
                  onChange={(value) => {
                    setPhone(value)
                    onContactChange?.("phone", value)
                  }}
                />
                <FieldError id="change-phone-error">{errors.phone}</FieldError>
              </Field>
            </div>
            <GenderField
              id="change-gender"
              isRequired={isGenderRequired}
              error={genderError}
              value={gender}
              onChange={chooseGender}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      {questions.length > 0 ? (
        <Card
          id={SECTIONS.changeQuestions}
          className={PART_CLASS}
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

      <Card
        id={SECTIONS.changeTerms}
        className={PART_CLASS}
      >
        <CardHeader>
          <CardTitle>Termíny</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            {terms.map((term) => {
              const isAdded = term.status === null && selected.includes(term.id)
              const isRemoved = term.status !== null && !selected.includes(term.id)
              const isChangeNoticeVisible = isAdded || (isRemoved && !isEverythingRemoved)

              return (
                <div
                  key={term.id}
                  className="relative rounded-xl bg-muted px-3 py-2 has-data-[state=checked]:bg-accent"
                >
                  <Field orientation="horizontal">
                    <Checkbox
                      id={`term-${term.id}`}
                      className="relative z-10"
                      defaultChecked={term.status !== null}
                      onCheckedChange={(checked) => toggle(term.id, checked === true)}
                    />
                    <FieldLabel
                      htmlFor={`term-${term.id}`}
                      className="min-w-0 flex-1 after:absolute after:inset-0"
                    >
                      <span className="flex flex-col gap-1">
                        <span>{term.label}</span>
                        <span className="font-normal text-muted-foreground">{term.details}</span>
                      </span>
                    </FieldLabel>
                    {term.status ? (
                      <span className="relative z-10">
                        <ParticipationBadge status={term.status} />
                      </span>
                    ) : null}
                  </Field>
                  {isChangeNoticeVisible ? (
                    <div className="pt-3">
                      {isAdded ? (
                        <Notice
                          tone="info"
                          role="status"
                          title={`Přidání termínu ${term.label}`}
                        >
                          {copy.addedTerm}
                        </Notice>
                      ) : (
                        <Notice
                          tone="info"
                          role="status"
                          title={`Odhlášení z termínu ${term.label}`}
                        >
                          {copy.removedTerm}
                        </Notice>
                      )}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </FieldGroup>
          {isEverythingRemoved ? (
            <div className="mt-4">
              <Notice
                tone="warning"
                role="status"
                title="Odhlášení ze všech termínů"
              >
                {copy.removedAll}
              </Notice>
            </div>
          ) : null}
          {isEveryTermHeld ? (
            <p className="mt-6 text-sm text-muted-foreground">{copy.everyTermHeld}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card
        id={SECTIONS.changeAccommodation}
        className={PART_CLASS}
      >
        <CardHeader>
          <CardTitle>Ubytování a spolubydlící</CardTitle>
        </CardHeader>
        <CardContent>{accommodationContent}</CardContent>
      </Card>

      <Card
        id={SECTIONS.changeNeeds}
        className={PART_CLASS}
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

/** A part a link lands on: its title clears the sticky header. */
const PART_CLASS = "scroll-mt-32"

// The parts of a long form at a glance (S5-T08): a participant jumps to the one to change instead of
// scrolling through the others.
function PartLinks({ hasQuestions }: { hasQuestions: boolean }) {
  const [activeHash, setActiveHash] = useState<string>(SECTIONS.changeContact)
  useEffect(() => {
    const hash = window.location.hash.slice(1)
    if (!hash) return
    requestAnimationFrame(() => {
      document.getElementById(hash)?.scrollIntoView({ block: "start" })
    })
  }, [])
  useEffect(() => {
    const ids = [
      SECTIONS.changeContact,
      ...(hasQuestions ? [SECTIONS.changeQuestions] : []),
      SECTIONS.changeTerms,
      SECTIONS.changeAccommodation,
      SECTIONS.changeNeeds,
    ]
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (visible) setActiveHash(visible.target.id)
      },
      { rootMargin: "-120px 0px -65% 0px" },
    )
    ids.forEach((id) => {
      const section = document.getElementById(id)
      if (section) observer.observe(section)
    })
    return () => observer.disconnect()
  }, [hasQuestions])
  const parts = [
    { hash: SECTIONS.changeContact, label: "Osobní údaje" },
    ...(hasQuestions ? [{ hash: SECTIONS.changeQuestions, label: "Otázky pořadatele" }] : []),
    { hash: SECTIONS.changeTerms, label: "Termíny" },
    { hash: SECTIONS.changeAccommodation, label: "Ubytování a spolubydlící" },
    { hash: SECTIONS.changeNeeds, label: "Doprava, strava a zdraví" },
  ]
  return (
    <nav
      aria-label="Části přihlášky"
      className="sticky top-18 z-30 bg-background/95 py-2 backdrop-blur"
    >
      <HorizontalOverflowViewport>
        <ul className="flex min-w-max gap-2">
          {parts.map((part) => (
            <li
              key={part.hash}
              className="shrink-0"
            >
              <Button
                asChild
                variant={activeHash === part.hash ? "secondary" : "outline"}
                size="sm"
              >
                {/* A jump within the page: a router link would mark every part as the current page. */}
                <a
                  href={`#${part.hash}`}
                  aria-current={activeHash === part.hash ? "location" : undefined}
                >
                  {part.label}
                </a>
              </Button>
            </li>
          ))}
        </ul>
      </HorizontalOverflowViewport>
    </nav>
  )
}
