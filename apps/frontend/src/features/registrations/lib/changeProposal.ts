import { toE164 } from "@/lib/phone"
import { PHONE_FIELD_MESSAGE } from "@/lib/phoneCountries"

import { type ChangeProposal } from "@/features/registrations/api/registrationChangeSchemas"
import {
  type Gender,
  type GenderAnswer,
  type RegistrationNeeds,
} from "@/features/registrations/api/registrationSchemas"
import { type AnswerValues } from "@/features/registrations/components/QuestionAnswersFields"
import { type ContactErrors } from "@/features/registrations/components/RegistrationChangeForm"
import { toGenderAnswer } from "@/features/registrations/lib/gender"
import { normalizeNeeds, sameNeeds } from "@/features/registrations/lib/registrationNeeds"

/** What the edit form currently holds. */
export type EditState = {
  firstName: string
  lastName: string
  phone: string
  /** Null is "not answered" (F64). */
  gender: Gender | null
  /** Own words for "Jiná odpověď" as typed. */
  genderOther: string | null
  /** Transport, diet and health (F63). */
  needs: RegistrationNeeds
  /**
   * The terms the participant wants to take part in: the held ones are
   * preselected, unticking one cancels it, ticking another adds it (F35-2c).
   */
  selectedTermIds: string[]
  /** The chosen option by question of the organizer (#485); null is no answer. */
  answers: AnswerValues
}

/** The registration as it is now. */
type Current = {
  /** The terms it holds (not cancelled). */
  heldTermIds: string[]
  firstName: string
  lastName: string
  phone: string
  needs: RegistrationNeeds
  /** The answers given now, by question. */
  answers: AnswerValues
} & GenderAnswer

/** The limits of the registration form (S2-07); the server checks them again. */
export const NAME_MAX_LENGTH = 100

const nameError = (value: string, empty: string, label: string) => {
  const trimmed = value.trim()
  if (trimmed === "") return empty
  if (trimmed.length > NAME_MAX_LENGTH) return `${label} může mít nejvýše ${NAME_MAX_LENGTH} znaků.`
  return undefined
}

/** The fields the registration form requires, by its rules; the server validates them again. */
export function validateContact(state: EditState): ContactErrors {
  const errors: ContactErrors = {
    firstName: nameError(state.firstName, "Vyplňte jméno.", "Jméno"),
    lastName: nameError(state.lastName, "Vyplňte příjmení.", "Příjmení"),
    phone:
      state.phone.trim() === ""
        ? "Vyplňte telefon."
        : toE164(state.phone) === null
          ? PHONE_FIELD_MESSAGE
          : undefined,
  }
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message !== undefined))
}

/**
 * Only what differs from the registration is proposed; null when nothing does.
 * A held term that is no longer selected is cancelled, a selected one that is
 * not held is added next to the others (F35-2c).
 */
export function buildProposal(contact: Current, state: EditState): ChangeProposal | null {
  const proposal: ChangeProposal = { moves: [], cancelledTermIds: [] }
  if (state.firstName.trim() !== contact.firstName) proposal.firstName = state.firstName.trim()
  if (state.lastName.trim() !== contact.lastName) proposal.lastName = state.lastName.trim()
  // Compared and sent as E.164, however it is typed: "+420 (777) 123-456".
  const phone = toE164(state.phone) ?? state.phone.trim()
  if (phone !== (toE164(contact.phone) ?? contact.phone)) proposal.phone = phone
  // Null is sent as such: it clears the answer. Another answer than "Jiná
  // odpověď" drops its own words on the server by itself.
  const answer = toGenderAnswer(state)
  if (answer.gender !== contact.gender) proposal.gender = answer.gender
  if (answer.gender === "other" && answer.genderOther !== contact.genderOther) {
    proposal.genderOther = answer.genderOther
  }
  // The needs change as one block, like the server stores them.
  if (!sameNeeds(state.needs, contact.needs)) proposal.needs = normalizeNeeds(state.needs)
  const answers = Object.entries(state.answers)
    .filter(([questionId, optionId]) => (contact.answers[questionId] ?? null) !== optionId)
    .map(([questionId, optionId]) => ({ questionId, optionId }))
  if (answers.length > 0) proposal.answers = answers

  const selected = new Set(state.selectedTermIds)
  const held = new Set(contact.heldTermIds)
  proposal.cancelledTermIds = contact.heldTermIds.filter((termId) => !selected.has(termId))
  const added = state.selectedTermIds.filter((termId) => !held.has(termId))
  if (added.length > 0) proposal.addedTermIds = added

  const isChanged =
    proposal.firstName !== undefined ||
    proposal.lastName !== undefined ||
    proposal.phone !== undefined ||
    proposal.gender !== undefined ||
    proposal.genderOther !== undefined ||
    proposal.needs !== undefined ||
    answers.length > 0 ||
    added.length > 0 ||
    proposal.cancelledTermIds.length > 0
  return isChanged ? proposal : null
}

/**
 * Adds or replaces a term: the term is evaluated by the answers, so every
 * required one is needed first. A data correction or a cancellation is saved
 * without an unrelated missing answer (F10-1, #485).
 */
export const changesTerms = (proposal: ChangeProposal): boolean =>
  proposal.moves.length > 0 || (proposal.addedTermIds?.length ?? 0) > 0
