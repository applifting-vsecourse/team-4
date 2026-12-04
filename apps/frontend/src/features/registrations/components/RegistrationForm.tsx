import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { IconArrowLeft, IconCalendarX, IconCheck } from "@tabler/icons-react"
import { useForm, useWatch, type FieldPath } from "react-hook-form"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { DefinitionList, DefinitionRow } from "@/components/DefinitionList"
import { EmptyState } from "@/components/EmptyState"
import { FormError } from "@/components/FormError"
import { Notice } from "@/components/Notice"
import { PendingButton } from "@/components/PendingButton"
import { PhoneField } from "@/components/PhoneField"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { formatCalendarRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { formatPhone, toE164 } from "@/lib/phone"
import { PHONE_FIELD_MESSAGE } from "@/lib/phoneCountries"

import type { FormQuestion } from "@/features/registrations/api/questionSchemas"
import {
  genderOtherSchema,
  genderSchema,
  NO_NEEDS,
  type RegistrationNeeds,
  type SelectableTerm,
} from "@/features/registrations/api/registrationSchemas"
import { GenderField } from "@/features/registrations/components/GenderField"
import { ParticipationConditionsField } from "@/features/registrations/components/ParticipationConditionsField"
import { QuestionAnswersFields } from "@/features/registrations/components/QuestionAnswersFields"
import {
  QuestionAnswersList,
  type AnsweredQuestion,
} from "@/features/registrations/components/QuestionAnswersList"
import { RegistrationNeedsFields } from "@/features/registrations/components/RegistrationNeedsFields"
import { RegistrationNeedsList } from "@/features/registrations/components/RegistrationNeedsSummary"
import { RegistrationStepRail } from "@/features/registrations/components/RegistrationStepRail"
import { RequiredMark } from "@/features/registrations/components/RequiredMark"
import { genderText } from "@/features/registrations/lib/gender"
import {
  CONDITIONS_MESSAGE,
  type RegistrationSubmitError,
} from "@/features/registrations/lib/registrationErrors"
import { newRegistrationNeedsSchema } from "@/features/registrations/lib/registrationNeeds"

const baseSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "Vyplňte jméno.")
    .max(100, "Jméno může mít nejvýše 100 znaků."),
  lastName: z
    .string()
    .trim()
    .min(1, "Vyplňte příjmení.")
    .max(100, "Příjmení může mít nejvýše 100 znaků."),
  email: z
    .string()
    .trim()
    .min(1, "Vyplňte e-mail.")
    .max(320, "E-mail může mít nejvýše 320 znaků.")
    .email("Zadejte platný e-mail."),
  phone: z
    .string()
    .trim()
    .min(1, "Vyplňte telefon.")
    .refine((value) => toE164(value) !== null, PHONE_FIELD_MESSAGE),
  termIds: z.array(z.string()).min(1, "Vyberte alespoň jeden termín."),
  /** Voluntary (F64); null is "not answered". */
  gender: genderSchema.nullable(),
  /** Own words for "Jiná odpověď"; sent only beside it. */
  genderOther: genderOtherSchema,
  needs: newRegistrationNeedsSchema,
  /** The chosen option by question of the organizer (#485); null is no answer. */
  answers: z.record(z.string(), z.string().nullable()),
  /** Read-confirmation of the participation terms (F07); never persisted. */
  conditionsConfirmed: z.boolean(),
})

export type RegistrationFormValues = z.infer<typeof baseSchema>

// Confirmation is required only when the event has participation terms; an
// answer only to a required question (#485).
export const GENDER_REQUIRED = "Vyberte odpověď, i kdyby to mělo být „Nechci uvést“."

const createSchema = (isRequired: boolean, questions: FormQuestion[], isGenderRequired: boolean) =>
  (isRequired
    ? baseSchema.extend({
        conditionsConfirmed: z.boolean().refine((isConfirmed) => isConfirmed, CONDITIONS_MESSAGE),
      })
    : baseSchema
  ).superRefine((values, context) => {
    // Rooms are split by gender: an answer is needed, "Nechci uvést" counts.
    if (isGenderRequired && values.gender === null) {
      context.addIssue({ code: "custom", path: ["gender"], message: GENDER_REQUIRED })
    }
    for (const question of questions) {
      // An option the organizer removed since (a stored draft) is no answer.
      const optionId = values.answers[question.id]
      if (question.isRequired && !question.options.some((option) => option.id === optionId)) {
        context.addIssue({
          code: "custom",
          path: ["answers", question.id],
          message: "Vyberte odpověď.",
        })
      }
    }
  })

const EMPTY: RegistrationFormValues = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  termIds: [],
  gender: null,
  genderOther: null,
  needs: NO_NEEDS,
  answers: {},
  conditionsConfirmed: false,
}

/**
 * The four steps of the registration (S5-T03) and the fields each one validates before the next.
 * Every field stays in the one form, so moving between the steps never loses a value.
 */
const STEPS: { title: string; fields: FieldPath<RegistrationFormValues>[] }[] = [
  { title: "Termíny", fields: ["termIds"] },
  {
    title: "Účastník a kontakt",
    fields: ["firstName", "lastName", "email", "phone", "gender", "genderOther"],
  },
  { title: "Doplňující údaje", fields: ["answers", "needs"] },
  { title: "Souhrn a odeslání", fields: ["conditionsConfirmed"] },
]
const STEP_TITLES = STEPS.map((step) => step.title)
const LAST_STEP = STEPS.length - 1
const QUESTIONS_STEP = STEPS.findIndex((step) => step.fields.includes("answers"))

/** Smooth scrolling only for those who did not ask the system for reduced motion. */
const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"

type RegistrationFormProps = {
  terms: SelectableTerm[]
  /** Participation terms of the event (F07); blank means nothing to confirm. */
  conditions: string
  /** The organizer's categorical questions (#485), in form order. */
  questions?: FormQuestion[]
  /** Rooms are split by gender, so the gender answer is required. */
  isGenderRequired?: boolean
  /**
   * Values to start from, e.g. a draft kept for the browser tab or the contact
   * details of the signed-in participant's profile; never a confirmation.
   */
  initialValues?: Partial<Omit<RegistrationFormValues, "conditionsConfirmed">> | null
  /** Every change of the typed values, e.g. to keep them as a draft. */
  onValuesChange?: (values: Omit<RegistrationFormValues, "conditionsConfirmed">) => void
  isSubmitting: boolean
  submitError: RegistrationSubmitError | null
  onSubmit: (values: RegistrationFormValues) => void
}

// The fixed form of an adult participant (S2-07), with the optional
// transport, diet and health data for the whole registration (F63), in four steps (S5-T03).
// Free beds, occupancy and waitlisting are deliberately absent: the server decides each
// term when saving (S2-08), and a full term can be selected like any other.
export function RegistrationForm({
  terms,
  conditions,
  questions = [],
  isGenderRequired = false,
  initialValues,
  onValuesChange,
  isSubmitting,
  submitError,
  onSubmit,
}: RegistrationFormProps) {
  const hasConditions = conditions.trim() !== ""
  const schema = useMemo(
    () => createSchema(hasConditions, questions, isGenderRequired),
    [hasConditions, questions, isGenderRequired],
  )
  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    // A confirmation is never carried over from an earlier visit.
    defaultValues: { ...EMPTY, ...initialValues, conditionsConfirmed: false },
  })
  const { setError } = form
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
  const formElement = useRef<HTMLFormElement>(null)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const hasMoved = useRef(false)
  const values = useWatch({ control: form.control })
  const selectedIds = values.termIds ?? []
  const selected = terms.filter((term) => selectedIds.includes(term.id))
  const totalMinor = selected.reduce((sum, term) => sum + term.priceMinor, 0)

  // Only a change is reported, not the opened form: prefilled values that were
  // never touched are no draft (S4-08).
  useEffect(() => {
    if (!onValuesChange) return
    const subscription = form.watch((typed) => {
      onValuesChange({
        firstName: typed.firstName ?? "",
        lastName: typed.lastName ?? "",
        email: typed.email ?? "",
        phone: typed.phone ?? "",
        termIds: (typed.termIds ?? []).filter((id): id is string => typeof id === "string"),
        gender: typed.gender ?? null,
        genderOther: typed.genderOther ?? null,
        // Complete, unlike the watched copy, which types every part as optional.
        needs: form.getValues("needs"),
        answers: form.getValues("answers"),
      })
    })
    return () => subscription.unsubscribe()
  }, [form, onValuesChange])

  // A new step starts at its heading, for the keyboard and the screen reader alike.
  useEffect(() => {
    if (!hasMoved.current) return
    stepHeading.current?.focus({ preventScroll: true })
    formElement.current?.scrollIntoView({ block: "start", behavior: scrollBehavior() })
  }, [step])

  const goTo = (next: number) => {
    hasMoved.current = true
    setStep(next)
    setReached((furthest) => Math.max(furthest, next))
  }

  // The first invalid field in page order, whatever kind of control it is, once its error shows.
  const focusFirstInvalid = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const field = formElement.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
        field?.focus({ preventScroll: true })
        field?.scrollIntoView({ block: "center", behavior: scrollBehavior() })
      }),
    )

  const goToStepOf = (fields: string[]) => {
    const invalid = STEPS.findIndex((candidate) =>
      candidate.fields.some((name) => fields.includes(name)),
    )
    if (invalid >= 0 && invalid !== step) goTo(invalid)
    focusFirstInvalid()
  }

  // A refused term selection is explained at the terms, so the form returns to them.
  useEffect(() => {
    if (submitError?.kind === "terms") {
      setError("termIds", { type: "server", message: submitError.message })
      hasMoved.current = true
      setStep(0)
    }
    if (submitError?.kind === "conditions") {
      setError("conditionsConfirmed", { type: "server", message: submitError.message })
    }
    // Changed questions are explained where they are answered.
    if (submitError?.kind === "questions") {
      hasMoved.current = true
      setStep(QUESTIONS_STEP)
    }
  }, [submitError, setError])

  const next = async () => {
    // The answers and the needs are one field each with errors per part; react-hook-form keeps
    // such an error from a step's check only when the check names the parts.
    const fields: FieldPath<RegistrationFormValues>[] =
      step === 2
        ? [
            ...questions.map((question) => `answers.${question.id}` as const),
            "needs.transportThere",
            "needs.transportThereNote",
            "needs.transportBack",
            "needs.transportBackNote",
            "needs.diet",
            "needs.dietNote",
            "needs.health",
          ]
        : STEPS[step]!.fields
    const isValid = await form.trigger(fields)
    if (isValid) goTo(step + 1)
    else focusFirstInvalid()
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    // Enter in a field of an earlier step moves on instead of sending.
    if (step < LAST_STEP) {
      event.preventDefault()
      void next()
      return
    }
    return form.handleSubmit(onSubmit, (errors) => goToStepOf(Object.keys(errors)))(event)
  }

  if (terms.length === 0) {
    return (
      <EmptyState
        icon={IconCalendarX}
        title="Akce nemá termíny k výběru"
        description="Pořadatel zatím nevypsal žádný termín, a proto se na akci nelze přihlásit. Zkuste to později."
      />
    )
  }

  const fullName = `${values.firstName ?? ""} ${values.lastName ?? ""}`.trim()
  // The last step recaps every value itself (S5-T08), so the done steps fold into a line only before it.
  const doneSummaries = [
    selected.map((term) => term.label).join(", "),
    [fullName, values.email].filter(Boolean).join(", "),
  ]
  const doneSteps = step < LAST_STEP ? STEPS.slice(0, step) : []
  const answered: AnsweredQuestion[] = questions.map((question) => ({
    questionId: question.id,
    question: question.label,
    option:
      question.options.find((option) => option.id === values.answers?.[question.id])?.label ?? null,
  }))
  const phone = toE164(values.phone ?? "")

  return (
    <Form {...form}>
      <form
        ref={formElement}
        noValidate
        aria-label="Přihláška na akci"
        onSubmit={submit}
        className="scroll-mt-24 space-y-4"
      >
        <RegistrationStepRail
          steps={STEP_TITLES}
          current={step}
          reached={reached}
          onSelect={goTo}
        />

        {doneSteps.map((done, index) => (
          <Card key={done.title}>
            <CardContent>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"
                >
                  <IconCheck className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{done.title}</p>
                  <p className="text-sm wrap-break-word text-muted-foreground">
                    {doneSummaries[index]}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Změnit ${done.title.toLowerCase()}`}
                  onClick={() => goTo(index)}
                >
                  Změnit
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        <Card>
          <CardContent>
            <section
              aria-labelledby="registration-step-heading"
              className="space-y-6"
            >
              <h2
                id="registration-step-heading"
                ref={stepHeading}
                tabIndex={-1}
                className="text-h3 outline-none"
              >
                {STEPS[step]!.title}
              </h2>

              {step === 0 ? (
                <>
                  <FormField
                    control={form.control}
                    name="termIds"
                    render={({ field, fieldState }) => (
                      <FormItem>
                        <FieldSet>
                          <FieldLegend className="sr-only">Termíny</FieldLegend>
                          <div className="space-y-3">
                            {terms.map((term) => {
                              const id = `registration-term-${term.id}`
                              return (
                                <div
                                  key={term.id}
                                  className="relative rounded-xl border border-input bg-card p-4 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent"
                                >
                                  <Field
                                    orientation="horizontal"
                                    data-invalid={fieldState.error ? true : undefined}
                                  >
                                    <Checkbox
                                      id={id}
                                      aria-invalid={fieldState.error ? true : undefined}
                                      checked={field.value.includes(term.id)}
                                      onCheckedChange={(checked) =>
                                        field.onChange(
                                          checked === true
                                            ? [...field.value, term.id]
                                            : field.value.filter((termId) => termId !== term.id),
                                        )
                                      }
                                    />
                                    <FieldLabel
                                      htmlFor={id}
                                      className="relative min-w-0 flex-1 after:absolute after:inset-0"
                                    >
                                      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                        <span className="min-w-0 break-words">
                                          {term.label}
                                          <span className="mt-2 block font-normal text-muted-foreground">
                                            {formatCalendarRange(term.startDate, term.endDate)}
                                          </span>
                                        </span>
                                        <span className="font-mono">
                                          {formatCzk(term.priceMinor)}
                                        </span>
                                      </span>
                                    </FieldLabel>
                                  </Field>
                                </div>
                              )
                            })}
                          </div>
                        </FieldSet>
                        <FormMessage className="min-h-0" />
                      </FormItem>
                    )}
                  />
                  <PaymentNote />
                </>
              ) : null}

              {step === 1 ? (
                <>
                  <FieldSet>
                    <FieldLegend className="sr-only">Kontaktní údaje</FieldLegend>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <FormField
                        control={form.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              Jméno <RequiredMark />
                            </FormLabel>
                            <FormControl>
                              <Input
                                autoComplete="given-name"
                                aria-required
                                placeholder="Zadejte své jméno"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage className="min-h-0" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="lastName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              Příjmení <RequiredMark />
                            </FormLabel>
                            <FormControl>
                              <Input
                                autoComplete="family-name"
                                aria-required
                                placeholder="Zadejte své příjmení"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage className="min-h-0" />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              E-mail <RequiredMark />
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="email"
                                aria-required
                                autoComplete="email"
                                placeholder="jmeno@example.cz"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage className="min-h-0" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              Telefon <RequiredMark />
                            </FormLabel>
                            <FormControl>
                              <PhoneField {...field} />
                            </FormControl>
                            <FormMessage className="min-h-0" />
                          </FormItem>
                        )}
                      />
                    </div>
                  </FieldSet>
                  {isGenderRequired ? (
                    <FormField
                      control={form.control}
                      name="gender"
                      render={({ field, fieldState }) => (
                        <GenderField
                          id="registration-gender"
                          isRequired
                          error={fieldState.error?.message}
                          value={{ gender: field.value, genderOther: values.genderOther ?? null }}
                          onChange={(answer) => {
                            field.onChange(answer.gender)
                            form.setValue("genderOther", answer.genderOther)
                          }}
                        />
                      )}
                    />
                  ) : null}
                </>
              ) : null}

              {step === QUESTIONS_STEP ? (
                <>
                  {submitError?.kind === "questions" ? (
                    <SubmitErrorAlert
                      error={submitError}
                      hasConditionsField={hasConditions}
                    />
                  ) : null}
                  {questions.length > 0 ? (
                    <StepPart title="Otázky k účasti">
                      <FormField
                        control={form.control}
                        name="answers"
                        // The field's own state: it renders again when the step's check sets an error.
                        render={({ field, fieldState }) => (
                          <QuestionAnswersFields
                            idPrefix="registration-answer"
                            questions={questions}
                            value={field.value}
                            onChange={field.onChange}
                            errors={Object.fromEntries(
                              questions.map((question) => [
                                question.id,
                                (
                                  fieldState.error as
                                    Record<string, { message?: string }> | undefined
                                )?.[question.id]?.message,
                              ]),
                            )}
                          />
                        )}
                      />
                    </StepPart>
                  ) : null}
                  <StepPart title="Doprava, strava a zdraví">
                    <FieldSet>
                      <FieldLegend className="sr-only">Doprava, strava a zdraví</FieldLegend>
                      <FormField
                        control={form.control}
                        name="needs"
                        render={({ field, fieldState }) => {
                          const errors = fieldState.error as
                            | Partial<Record<keyof RegistrationNeeds, { message?: string }>>
                            | undefined
                          return (
                            <RegistrationNeedsFields
                              defaultValue={field.value}
                              onChange={field.onChange}
                              errors={{
                                transportThere: errors?.transportThere?.message,
                                transportThereNote: errors?.transportThereNote?.message,
                                transportBack: errors?.transportBack?.message,
                                transportBackNote: errors?.transportBackNote?.message,
                                diet: errors?.diet?.message,
                                dietNote: errors?.dietNote?.message,
                                health: errors?.health?.message,
                              }}
                            />
                          )
                        }}
                      />
                    </FieldSet>
                  </StepPart>
                </>
              ) : null}

              {step === LAST_STEP ? (
                <>
                  <SummaryPart
                    title={STEPS[0]!.title}
                    onChange={() => goTo(0)}
                  >
                    <ul className="divide-y">
                      {selected.map((term) => (
                        <li
                          key={term.id}
                          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0"
                        >
                          <span className="min-w-0">
                            <span className="block font-semibold wrap-break-word">
                              {term.label}
                            </span>
                            <span className="block text-sm text-muted-foreground">
                              {formatCalendarRange(term.startDate, term.endDate)}
                            </span>
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatCzk(term.priceMinor)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <PaymentNote />
                  </SummaryPart>
                  <SummaryPart
                    title={STEPS[1]!.title}
                    onChange={() => goTo(1)}
                  >
                    <DefinitionList layout="grid">
                      <DefinitionRow label="Jméno a příjmení">{fullName}</DefinitionRow>
                      <DefinitionRow label="E-mail">{values.email}</DefinitionRow>
                      <DefinitionRow label="Telefon">
                        {phone ? formatPhone(phone) : values.phone}
                      </DefinitionRow>
                      {isGenderRequired ? (
                        <DefinitionRow label="Pohlaví pro ubytování">
                          {genderText(values.gender ?? null)}
                          {values.gender === "other" && values.genderOther
                            ? `: ${values.genderOther}`
                            : null}
                        </DefinitionRow>
                      ) : null}
                    </DefinitionList>
                  </SummaryPart>
                  <SummaryPart
                    title={STEPS[QUESTIONS_STEP]!.title}
                    onChange={() => goTo(QUESTIONS_STEP)}
                  >
                    {answered.length > 0 ? (
                      <QuestionAnswersList
                        answers={answered}
                        layout="grid"
                      />
                    ) : null}
                    <RegistrationNeedsList
                      values={form.getValues("needs")}
                      layout="grid"
                      isHealthFolded
                    />
                  </SummaryPart>
                  {hasConditions ? (
                    <ParticipationConditionsField
                      control={form.control}
                      conditions={conditions}
                    />
                  ) : null}
                  {/* Changed questions are explained at the answers, where the form moves next;
                      showing them here too would flash before the move. */}
                  {submitError && submitError.kind !== "questions" ? (
                    <SubmitErrorAlert
                      error={submitError}
                      hasConditionsField={hasConditions}
                    />
                  ) : null}
                </>
              ) : null}
            </section>
          </CardContent>
        </Card>

        {/* The price and the way on stay on screen while the step scrolls. */}
        <div className="sticky bottom-3 z-10 flex items-center gap-3 rounded-full bg-sidebar py-2 pr-2 pl-5 text-sidebar-foreground shadow-lg">
          <section
            aria-labelledby="registration-total-heading"
            aria-live="polite"
            className="min-w-0 flex-1"
          >
            {/* Only the amount shows; the name stays for assistive tech (S5-T08). */}
            <p
              id="registration-total-heading"
              className="sr-only"
            >
              Cena vybraných termínů
            </p>
            <p className="font-mono text-base font-semibold">{formatCzk(totalMinor)}</p>
          </section>
          {step > 0 ? (
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Zpět"
              onClick={() => goTo(step - 1)}
            >
              <IconArrowLeft aria-hidden />
            </Button>
          ) : null}
          {step < LAST_STEP ? (
            <Button
              type="button"
              onClick={() => void next()}
            >
              Pokračovat
            </Button>
          ) : (
            <PendingButton
              type="submit"
              isPending={isSubmitting}
            >
              {isSubmitting ? "Odesílám přihlášku…" : "Odeslat přihlášku"}
            </PendingButton>
          )}
        </div>
      </form>
    </Form>
  )
}

function PaymentNote() {
  return (
    <p className="text-sm text-muted-foreground">
      Nejde o částku k úhradě. Potvrzení účasti v jednotlivých termínech a částku k úhradě uvidíte
      po odeslání.
    </p>
  )
}

// One done step in the summary (S5-T08): its values and „Změnit“, which opens the step again.
function SummaryPart({
  title,
  onChange,
  children,
}: {
  title: string
  onChange: () => void
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className="space-y-3 border-t pt-6 first:border-t-0 first:pt-0"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-h4">{title}</h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Změnit ${title.toLowerCase()}`}
          onClick={onChange}
        >
          Změnit
        </Button>
      </div>
      {children}
    </section>
  )
}

// A titled part of a step, e.g. the questions and the needs of „Doplňující údaje“.
function StepPart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="space-y-4 border-t pt-6 first:border-t-0 first:pt-0"
    >
      <h3 className="text-h4">{title}</h3>
      {children}
    </section>
  )
}

function SubmitErrorAlert({
  error,
  hasConditionsField,
}: {
  error: RegistrationSubmitError
  hasConditionsField: boolean
}) {
  if (error.kind === "terms") return null
  // The terms were added after this form loaded, so it has no checkbox to
  // explain the refusal at: ask for a reload instead of failing silently.
  if (error.kind === "conditions") {
    return hasConditionsField ? null : (
      <FormError message="Akce má nově podmínky účasti. Načtěte stránku znovu, přečtěte si je a potvrďte. Vyplněné údaje zůstanou zachované." />
    )
  }
  if (error.kind === "already_registered") {
    return (
      <Notice
        tone="info"
        title="Přihláška s tímto e-mailem již existuje"
      >
        <p>
          Na tuto akci je s tímto e-mailem už přihláška uložená. Novou jsme nevytvořili a údaje té
          existující tady nezobrazujeme. Přihlášku uvidíte po ověření odkazem z e-mailu.
        </p>
        <Button
          variant="outline"
          size="sm"
          asChild
        >
          <a href={ROUTES.myRegistrations}>Vyžádat přihlašovací odkaz</a>
        </Button>
      </Notice>
    )
  }
  return error.kind === "unavailable" ? (
    <FormError
      title="Přihlašování není dostupné"
      message="Na tuto akci se teď nelze přihlásit. Přihláška nebyla uložena."
    />
  ) : (
    <FormError message={error.message} />
  )
}
