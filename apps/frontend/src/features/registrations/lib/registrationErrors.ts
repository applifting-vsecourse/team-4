import { readApiError, tooManyRequestsMessage } from "@/lib/apiError"

export const CONDITIONS_MESSAGE = "Potvrďte, že jste si přečetli podmínky účasti."

export type RegistrationSubmitError =
  | { kind: "already_registered" }
  | { kind: "unavailable" }
  | { kind: "terms"; message: string }
  | { kind: "conditions"; message: string }
  /** The organizer changed the questions after the form opened (#485). */
  | { kind: "questions"; message: string }
  | { kind: "message"; message: string }

/** Maps a refused or failed submit; none of them is shown as success. */
export function describeRegistrationError(error: unknown): RegistrationSubmitError {
  const apiError = readApiError(error)
  const overLimit = tooManyRequestsMessage(error)
  if (overLimit) return { kind: "message", message: overLimit }
  if (apiError.code === "already_registered") return { kind: "already_registered" }
  if (apiError.status === 404) return { kind: "unavailable" }
  if (apiError.code === "term_unknown") {
    return { kind: "terms", message: apiError.message ?? "Vyberte termíny této akce." }
  }
  if (apiError.code === "conditions_unconfirmed") {
    return { kind: "conditions", message: apiError.message ?? CONDITIONS_MESSAGE }
  }
  if (apiError.code === "questions_changed") {
    return {
      kind: "questions",
      message:
        apiError.message ??
        "Otázky přihlášky se mezitím změnily. Zkontrolujte odpovědi a odešlete je znovu.",
    }
  }
  if (apiError.code === "submission_key_reused" && apiError.message) {
    return { kind: "message", message: apiError.message }
  }
  if (apiError.status === 400 && apiError.message) {
    return { kind: "message", message: apiError.message }
  }
  return {
    kind: "message",
    message:
      "Přihlášku se nepodařilo odeslat. Vyplněné údaje zůstaly zachované, zkuste to prosím znovu.",
  }
}
