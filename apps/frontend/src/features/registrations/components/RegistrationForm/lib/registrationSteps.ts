import { type FieldPath } from "react-hook-form"

import type { FormQuestion } from "@/features/registrations/api/questionSchemas"
import { type RegistrationFormValues } from "@/features/registrations/components/RegistrationForm/lib/registrationFormSchema"

type RegistrationField = FieldPath<RegistrationFormValues>

/**
 * The four steps of the registration and the fields each one validates before the next. Every
 * field stays in the one form, so moving between the steps never loses a value.
 */
export const STEPS: { title: string; fields: RegistrationField[] }[] = [
  { title: "Termíny", fields: ["termIds"] },
  {
    title: "Účastník a kontakt",
    fields: ["firstName", "lastName", "email", "phone", "gender", "genderOther"],
  },
  { title: "Doplňující údaje", fields: ["answers", "needs"] },
  { title: "Souhrn a odeslání", fields: ["conditionsConfirmed"] },
]
export const STEP_TITLES = STEPS.map((step) => step.title)
export const LAST_STEP = STEPS.length - 1
export const QUESTIONS_STEP = STEPS.findIndex((step) => step.fields.includes("answers"))

/**
 * The fields a step checks before the next one. The answers and the needs are one field each
 * with errors per part; react-hook-form keeps such an error from a step's check only when the
 * check names the parts.
 */
export const fieldsToCheck = (step: number, questions: FormQuestion[]): RegistrationField[] =>
  step === QUESTIONS_STEP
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

/** The first step holding one of the fields, or -1 when none does. */
export const stepOfFields = (fields: string[]) =>
  STEPS.findIndex((step) => step.fields.some((name) => fields.includes(name)))
