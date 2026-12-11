import { SECTIONS } from "@/app/routes"

export const PARTICIPANT_REGISTRATION_TABS = [
  "stay",
  "payments",
  "program",
  "details",
  "history",
] as const
export type ParticipantRegistrationTab = (typeof PARTICIPANT_REGISTRATION_TABS)[number]

export const isParticipantRegistrationTab = (value: string): value is ParticipantRegistrationTab =>
  PARTICIPANT_REGISTRATION_TABS.includes(value as ParticipantRegistrationTab)

/** The tab holding the section a link's hash points at; an unknown anchor is a change request. */
export function participantRegistrationTabForHash(
  hash: string,
): ParticipantRegistrationTab | undefined {
  const anchor = hash.replace(/^#/, "")
  if (!anchor) return undefined
  if (anchor === SECTIONS.registrationTerms) return "stay"
  if (anchor === SECTIONS.payment || anchor === SECTIONS.receivedPayments) return "payments"
  const detailsAnchors: string[] = [SECTIONS.registrationDiet, SECTIONS.registrationQuestions]
  if (detailsAnchors.includes(anchor)) {
    return "details"
  }
  return "history"
}
