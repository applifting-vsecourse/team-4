/** Chosen option by question id; null or missing is no answer. */
export type AnswerValues = Record<string, string | null>

/** A question of the organizer and the option chosen; null is no answer. */
export type AnsweredQuestion = { questionId: string; question: string; option: string | null }
