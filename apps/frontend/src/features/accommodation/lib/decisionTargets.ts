/** The person whose hard attribute the organizer determines. */
export type DeterminationTarget = {
  registrationId: string
  /** E.g. "Alex Šimek". */
  person: string
  /** The participant's answer as the API stores it, e.g. `undisclosed`. */
  answer: string | null
  /** The valid determination being replaced, as the API stores it. */
  current: string | null
}

/** The person the organizer confirms in a term or puts on its waitlist. */
export type ParticipationDecisionTarget = {
  termId: string
  /** Already formatted, e.g. "1. turnus, 4.–11. 7. 2027". */
  term: string
  registrationId: string
  /** E.g. "Alex Šimek". */
  person: string
  decision: "confirm" | "waitlist"
  /**
   * Confirming a person without an effective value determines it here, in
   * the same step (spec v4 §3). Missing: nothing to determine.
   */
  determination?: {
    hardAttribute: { attribute: string; determiningValues: string[] }
    /** The participant's answer as the API stores it. */
    answer: string | null
  }
}
