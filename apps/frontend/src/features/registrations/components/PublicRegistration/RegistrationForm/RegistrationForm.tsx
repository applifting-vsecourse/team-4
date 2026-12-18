import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { IconCalendarX } from "@tabler/icons-react"
import { useForm, useWatch } from "react-hook-form"

import { EmptyState } from "@/components/EmptyState"
import { Card, CardContent } from "@/components/ui/card"
import { Form } from "@/components/ui/form"

import type { FormQuestion } from "@/features/registrations/api/questionSchemas"
import { type SelectableTerm } from "@/features/registrations/api/registrationSchemas"
import { ContactStep } from "@/features/registrations/components/PublicRegistration/RegistrationForm/ContactStep"
import { DetailsStep } from "@/features/registrations/components/PublicRegistration/RegistrationForm/DetailsStep"
import { DoneStepCard } from "@/features/registrations/components/PublicRegistration/RegistrationForm/DoneStepCard"
import { useDraftReporting } from "@/features/registrations/components/PublicRegistration/RegistrationForm/hooks/useDraftReporting"
import { useRegistrationSteps } from "@/features/registrations/components/PublicRegistration/RegistrationForm/hooks/useRegistrationSteps"
import {
  LAST_STEP,
  QUESTIONS_STEP,
  STEP_TITLES,
  STEPS,
} from "@/features/registrations/components/PublicRegistration/RegistrationForm/lib/registrationSteps"
import {
  doneStepSummaries,
  selectedTermsOf,
} from "@/features/registrations/components/PublicRegistration/RegistrationForm/lib/registrationSummary"
import { RegistrationStepRail } from "@/features/registrations/components/PublicRegistration/RegistrationForm/RegistrationStepRail"
import { StepActions } from "@/features/registrations/components/PublicRegistration/RegistrationForm/StepActions"
import { SummaryStep } from "@/features/registrations/components/PublicRegistration/RegistrationForm/SummaryStep/SummaryStep"
import { TermsStep } from "@/features/registrations/components/PublicRegistration/RegistrationForm/TermsStep"
import { type RegistrationSubmitError } from "@/features/registrations/lib/registrationErrors"
import {
  createRegistrationSchema,
  EMPTY_REGISTRATION,
  type RegistrationDraftValues,
  type RegistrationFormValues,
} from "@/features/registrations/lib/registrationFormSchema"

type RegistrationFormProps = {
  terms: SelectableTerm[]
  /** Participation terms of the event; blank means nothing to confirm. */
  conditions: string
  /** The organizer's categorical questions, in form order. */
  questions?: FormQuestion[]
  /** Rooms are split by gender, so the gender answer is required. */
  isGenderRequired?: boolean
  /**
   * Values to start from, e.g. a draft kept for the browser tab or the contact
   * details of the signed-in participant's profile; never a confirmation.
   */
  initialValues?: Partial<RegistrationDraftValues> | null
  /** Every change of the typed values, e.g. to keep them as a draft. */
  onValuesChange?: (values: RegistrationDraftValues) => void
  isSubmitting: boolean
  submitError: RegistrationSubmitError | null
  onSubmit: (values: RegistrationFormValues) => void
}

// The fixed form of an adult participant, with the optional transport, diet and health data
// for the whole registration, in four steps.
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
    () => createRegistrationSchema(hasConditions, questions, isGenderRequired),
    [hasConditions, questions, isGenderRequired],
  )
  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(schema),
    shouldFocusError: false,
    // A confirmation is never carried over from an earlier visit.
    defaultValues: { ...EMPTY_REGISTRATION, ...initialValues, conditionsConfirmed: false },
  })
  useDraftReporting(form, onValuesChange)
  const { step, reached, formRef, stepHeadingRef, goTo, next, submit } = useRegistrationSteps({
    form,
    questions,
    submitError,
    onSubmit,
  })
  const values = useWatch({ control: form.control })
  const selected = selectedTermsOf(terms, values.termIds)
  const totalMinor = selected.reduce((sum, term) => sum + term.priceMinor, 0)

  if (terms.length === 0) {
    return (
      <EmptyState
        icon={IconCalendarX}
        title="Akce nemá termíny k výběru"
        description="Pořadatel zatím nevypsal žádný termín, a proto se na akci nelze přihlásit. Zkuste to později."
      />
    )
  }

  // The last step recaps every value itself, so the done steps fold into a line only before it.
  const doneSteps = step < LAST_STEP ? STEPS.slice(0, step) : []
  const summaries = doneStepSummaries(selected, values)

  return (
    <Form {...form}>
      <form
        ref={formRef}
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
          <DoneStepCard
            key={done.title}
            title={done.title}
            summary={summaries[index]!}
            onChange={() => goTo(index)}
          />
        ))}

        <Card>
          <CardContent>
            <section
              aria-labelledby="registration-step-heading"
              className="space-y-6"
            >
              <h2
                id="registration-step-heading"
                ref={stepHeadingRef}
                tabIndex={-1}
                className="text-h3 outline-none"
              >
                {STEPS[step]!.title}
              </h2>
              {step === 0 ? <TermsStep terms={terms} /> : null}
              {step === 1 ? <ContactStep isGenderRequired={isGenderRequired} /> : null}
              {step === QUESTIONS_STEP ? (
                <DetailsStep
                  questions={questions}
                  selected={selected}
                  submitError={submitError}
                  hasConditions={hasConditions}
                />
              ) : null}
              {step === LAST_STEP ? (
                <SummaryStep
                  selected={selected}
                  questions={questions}
                  isGenderRequired={isGenderRequired}
                  conditions={conditions}
                  submitError={submitError}
                  onEdit={goTo}
                />
              ) : null}
            </section>
          </CardContent>
        </Card>

        <StepActions
          canGoBack={step > 0}
          isLastStep={step === LAST_STEP}
          totalMinor={totalMinor}
          isSubmitting={isSubmitting}
          onBack={() => goTo(step - 1)}
          onNext={() => void next()}
        />
      </form>
    </Form>
  )
}
