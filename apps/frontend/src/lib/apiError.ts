import { HTTPError } from "@/lib/api-client"

export type ApiErrorCode =
  | "event_locked"
  | "term_overlap"
  | "term_dates"
  | "bank_account_invalid"
  | "payment_settings_invalid"
  | "change_approval_invalid"
  | "presentation_invalid"
  | "photo_type"
  | "photo_too_large"
  | "photo_limit"
  | "opening_conditions_not_met"
  | "event_not_draft"
  | "room_label_taken"
  | "capacity_below_confirmed"
  | "term_unknown"
  | "conditions_unconfirmed"
  | "event_unavailable"
  | "already_registered"
  | "submission_key_reused"
  | "received_on_future"
  | "refunded_on_future"
  | "refund_exceeds_payments"
  | "paid_on_future"
  | "debt_reduced"
  | "nothing_to_pay"
  | "magic_link_invalid"
  | "participant_session_required"
  | "registration_unavailable"
  | "registration_stale"
  | "approval_changed"
  | "release_consent_required"
  | "answer_changed"
  | "determination_not_needed"
  | "no_hard_attribute"
  | "value_invalid"
  | "order_stale"
  | "person_not_movable"
  | "target_invalid"
  | "order_unchanged"
  | "proposal_stale"
  | "proposal_unavailable"
  | "nothing_to_confirm"
  | "not_undecided"
  | "already_waitlisted"
  | "determination_required"
  | "no_capacity"
  | "incompatible_rooms"
  | "term_changed"
  | "check_unavailable"
  | "change_pending"
  | "change_already_decided"
  | "change_invalid"
  | "no_change"
  | "registration_cancelled"
  | "term_not_active"
  | "term_conflict"
  | "programme_unavailable"
  | "programme_date_out_of_term"
  | "programme_date_invalid"
  | "programme_end_not_after_start"
  | "statement_format"
  | "statement_invalid"
  | "statement_too_large"
  | "transaction_already_paired"
  | "roommate_wishes_unavailable"
  | "roommate_invalid"
  | "placement_warnings"
  | "participant_not_confirmed"
  | "room_unavailable"
  | "placement_locked"
  | "not_placed"
  | "questions_changed"
  | "questions_invalid"
  | "question_answered"
  | "option_chosen"
  | "question_in_use"
  | "answer_required"
  | "answer_invalid"
  | "too_many_requests"
  | "transport_traveller_not_on_trip"
  | "free_event_limit"
  | "free_participant_limit"
  | "plan_change_scheduled"
  | "premium_required"

export type ApiError = {
  status: number | null
  code: ApiErrorCode | null
  field: string | null
  message: string | null
  /** Terms whose confirmed participants a refused room change would no longer fit. */
  conflicts: CapacityConflict[]
}

export type CapacityConflict = {
  termId: string
  termLabel: string
  proposedCapacity: number
  confirmedParticipants: number
  /**
   * Too few beds, or rooms the accommodation rules cannot fill with the
   * confirmed participants; absent is too few beds.
   */
  reason?: "capacity" | "incompatible_rooms"
}

const isConflict = (item: unknown): item is CapacityConflict => {
  if (typeof item !== "object" || item === null) return false
  const fields = item as Record<string, unknown>
  return (
    typeof fields.termId === "string" &&
    typeof fields.termLabel === "string" &&
    typeof fields.proposedCapacity === "number" &&
    typeof fields.confirmedParticipants === "number"
  )
}

const readConflicts = (value: unknown): CapacityConflict[] =>
  Array.isArray(value)
    ? value.filter(isConflict).map((conflict) => ({
        termId: conflict.termId,
        termLabel: conflict.termLabel,
        proposedCapacity: conflict.proposedCapacity,
        confirmedParticipants: conflict.confirmedParticipants,
        reason: conflict.reason === "incompatible_rooms" ? "incompatible_rooms" : "capacity",
      }))
    : []

/** What a public form shows when the server refuses a request over its rate limit. */
export const TOO_MANY_REQUESTS_MESSAGE = "Příliš mnoho požadavků. Zkuste to prosím později."

/** The server's message for a request over the rate limit; undefined for any other error. */
export function tooManyRequestsMessage(error: unknown): string | undefined {
  const { status, message } = readApiError(error)
  return status === 429 ? (message ?? TOO_MANY_REQUESTS_MESSAGE) : undefined
}

/**
 * Whether a failed write may still have been saved: no answer arrived, or the
 * server failed while handling it. A refusal (4xx) saved nothing.
 */
export const isOutcomeUnknown = (error: unknown): boolean => {
  const { status } = readApiError(error)
  return status === null || status >= 500
}

/** The server refused a Premium feature: the event's plan no longer allows it. */
export const isPremiumRequired = (error: unknown): boolean =>
  readApiError(error).code === "premium_required"

/**
 * Reads the `code` and `field` the API puts next to its message. ky reads the
 * error response body itself and hands it over as `error.data`; the response
 * body can no longer be read.
 */
export function readApiError(error: unknown): ApiError {
  if (!(error instanceof HTTPError)) {
    return { status: null, code: null, field: null, message: null, conflicts: [] }
  }
  const body: unknown = error.data
  const fields = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {}
  return {
    status: error.response.status,
    code: typeof fields.code === "string" ? (fields.code as ApiErrorCode) : null,
    field: typeof fields.field === "string" ? fields.field : null,
    message: typeof fields.message === "string" ? fields.message : null,
    conflicts: readConflicts(fields.conflicts),
  }
}
