import { useEffect, useRef, useState, type FormEvent } from "react"
import { type UseFormReturn } from "react-hook-form"

import type { FormQuestion } from "@/features/registrations/api/questionSchemas"
import { type RegistrationFormValues } from "@/features/registrations/components/RegistrationForm/lib/registrationFormSchema"
import {
  fieldsToCheck,
  LAST_STEP,
  QUESTIONS_STEP,
  stepOfFields,
} from "@/features/registrations/components/RegistrationForm/lib/registrationSteps"
import { type RegistrationSubmitError } from "@/features/registrations/lib/registrationErrors"

/** The step a refused submit is explained at, or null when it stays at the summary. */
const stepOfSubmitError = (error: RegistrationSubmitError | null) =>
  error?.kind === "terms" ? 0 : error?.kind === "questions" ? QUESTIONS_STEP : null

/** Smooth scrolling only for those who did not ask the system for reduced motion. */
const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"

type UseRegistrationStepsOptions = {
  form: UseFormReturn<RegistrationFormValues>
  questions: FormQuestion[]
  submitError: RegistrationSubmitError | null
  onSubmit: (values: RegistrationFormValues) => void
}

/**
 * The current and the furthest reached step of the registration: moving on only once the
 * step is valid, focus on the new step's heading or the first invalid field, and the step
 * a server error is explained at.
 */
export function useRegistrationSteps({
  form,
  questions,
  submitError,
  onSubmit,
}: UseRegistrationStepsOptions) {
  const { setError } = form
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
  // The opened form keeps the focus where the page put it; only a move takes it to the step.
  const [hasMoved, setHasMoved] = useState(false)
  const [shownError, setShownError] = useState<RegistrationSubmitError | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)

  // A refused term selection is explained at the terms and changed questions where they are
  // answered, so a new error of either kind returns the form to that step.
  if (submitError !== shownError) {
    setShownError(submitError)
    const errorStep = stepOfSubmitError(submitError)
    if (errorStep !== null && errorStep !== step) {
      setHasMoved(true)
      setStep(errorStep)
    }
  }

  // A new step starts at its heading, for the keyboard and the screen reader alike.
  useEffect(() => {
    if (!hasMoved) return
    stepHeadingRef.current?.focus({ preventScroll: true })
    formRef.current?.scrollIntoView({ block: "start", behavior: scrollBehavior() })
  }, [step, hasMoved])

  const goTo = (next: number) => {
    setHasMoved(true)
    setStep(next)
    setReached((furthest) => Math.max(furthest, next))
  }

  // The first invalid field in page order, whatever kind of control it is, once its error shows.
  const focusFirstInvalid = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
        field?.focus({ preventScroll: true })
        field?.scrollIntoView({ block: "center", behavior: scrollBehavior() })
      }),
    )

  const goToStepOf = (fields: string[]) => {
    const invalid = stepOfFields(fields)
    if (invalid >= 0 && invalid !== step) goTo(invalid)
    focusFirstInvalid()
  }

  // The server's reason shows at the field it concerns.
  useEffect(() => {
    if (submitError?.kind === "terms") {
      setError("termIds", { type: "server", message: submitError.message })
    }
    if (submitError?.kind === "conditions") {
      setError("conditionsConfirmed", { type: "server", message: submitError.message })
    }
  }, [submitError, setError])

  const next = async () => {
    const isValid = await form.trigger(fieldsToCheck(step, questions))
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

  return { step, reached, formRef, stepHeadingRef, goTo, next, submit }
}
