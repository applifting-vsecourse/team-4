import {
  type ParticipantRegistration,
  type ParticipantRegistrationDetail,
} from "@/features/registrations/api/participantRegistrationSchemas"
import {
  type ChangeProposal,
  type RegistrationChange,
} from "@/features/registrations/api/registrationChangeSchemas"
import { type AnsweredQuestion } from "@/features/registrations/components/QuestionAnswersList"

/** The newest decision or request first. */
export const newestChangesFirst = (changes: RegistrationChange[]) =>
  [...changes].sort(
    (a, b) =>
      new Date(b.decidedAt ?? b.createdAt).getTime() -
      new Date(a.decidedAt ?? a.createdAt).getTime(),
  )

/** The terms that have a programme to show: every one not cancelled. */
export const programmeTermsOf = (registration: ParticipantRegistration | undefined) =>
  registration?.terms.filter((term) => term.status !== "cancelled") ?? []

/** Cancelling the registration is a change that cancels every term still held. */
export const cancellationOf = (registration: ParticipantRegistration): ChangeProposal => ({
  moves: [],
  cancelledTermIds: registration.terms
    .filter((term) => term.status !== "cancelled")
    .map((term) => term.termId),
})

/** The chosen option's label by question of the organizer; null where none is chosen. */
export const answeredQuestionsOf = (
  registration: ParticipantRegistrationDetail,
): AnsweredQuestion[] =>
  registration.questions.map((question) => ({
    questionId: question.id,
    question: question.label,
    option:
      question.options.find(
        (option) =>
          option.id ===
          registration.answers.find((answer) => answer.questionId === question.id)?.optionId,
      )?.label ?? null,
  }))
