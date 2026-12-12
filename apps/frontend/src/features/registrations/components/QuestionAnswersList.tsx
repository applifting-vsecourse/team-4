import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"

/** A question of the organizer and the option chosen; null is no answer. */
export type AnsweredQuestion = { questionId: string; question: string; option: string | null }

type QuestionAnswersListProps = {
  answers: AnsweredQuestion[]
  /** `grid` puts the answers side by side on a wide page, e.g. the organizer's detail. */
  layout?: "inline" | "stacked" | "grid"
}

// The answers to the organizer's questions on a detail page: each question in
// form order with the chosen option, or "Neuvedeno".
export function QuestionAnswersList({ answers, layout = "inline" }: QuestionAnswersListProps) {
  return (
    <DefinitionList layout={layout}>
      {answers.map((answer) => (
        <DefinitionRow
          key={answer.questionId}
          label={answer.question}
        >
          {answer.option ?? "Neuvedeno"}
        </DefinitionRow>
      ))}
    </DefinitionList>
  )
}
