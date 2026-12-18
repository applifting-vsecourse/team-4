import type { FormQuestion } from "@/features/registrations/api/questionSchemas"
import { type SelectableTerm } from "@/features/registrations/api/registrationSchemas"
import { type AnsweredQuestion } from "@/features/registrations/components/QuestionAnswersList"

type TypedContact = { firstName?: string; lastName?: string; email?: string }

/** The selected terms in the event's order. */
export const selectedTermsOf = (terms: SelectableTerm[], termIds: readonly unknown[] = []) =>
  terms.filter((term) => termIds.includes(term.id))

export const fullNameOf = ({ firstName, lastName }: TypedContact) =>
  `${firstName ?? ""} ${lastName ?? ""}`.trim()

/** One line per done step, in step order, for the folded cards above the current step. */
export const doneStepSummaries = (selected: SelectableTerm[], contact: TypedContact) => [
  selected.map((term) => term.label).join(", "),
  [fullNameOf(contact), contact.email].filter(Boolean).join(", "),
]

/** The chosen option's label by question; null where nothing is chosen. */
export const answeredQuestions = (
  questions: FormQuestion[],
  answers: Partial<Record<string, string | null | undefined>> = {},
): AnsweredQuestion[] =>
  questions.map((question) => ({
    questionId: question.id,
    question: question.label,
    option: question.options.find((option) => option.id === answers[question.id])?.label ?? null,
  }))
