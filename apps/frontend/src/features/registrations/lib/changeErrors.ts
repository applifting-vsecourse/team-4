import { HTTPError } from "@/lib/api-client"
import { readApiError } from "@/lib/apiError"

import {
  changePreviewSchema,
  type ChangePreview,
} from "@/features/registrations/api/registrationChangeSchemas"

export type ChangeError =
  /** The registration changed meanwhile; the proposal must not overwrite it. */
  | { kind: "stale" }
  /** The refusal carries a fresh review: approval or a consent now applies. */
  | { kind: "approval_changed"; preview: ChangePreview }
  | { kind: "release_consent_required"; preview: ChangePreview }
  /** The organizer changed the questions meanwhile (#485): read them again. */
  | { kind: "questions_changed" }
  /** A participant's request waits for the organizer's decision (F10-1). */
  | { kind: "pending" }
  /** Shown as it is; retrying helps only when the server gave no reason. */
  | { kind: "message"; message: string; isRetryable: boolean }

const FALLBACK = "Změnu se nepodařilo odeslat. Zkuste to prosím znovu."

const readPreview = (error: unknown): ChangePreview | null => {
  if (!(error instanceof HTTPError)) return null
  const data: unknown = error.data
  const preview =
    typeof data === "object" && data !== null ? (data as { preview?: unknown }).preview : null
  const parsed = changePreviewSchema.safeParse(preview)
  return parsed.success ? parsed.data : null
}

/** Maps a refused or failed submit; none of them is shown as success. */
export function describeChangeError(error: unknown): ChangeError {
  const { code, status, message } = readApiError(error)
  const preview = readPreview(error)
  if (code === "registration_stale") return { kind: "stale" }
  if (code === "questions_changed") return { kind: "questions_changed" }
  if (code === "change_pending") return { kind: "pending" }
  if (code === "approval_changed" && preview) return { kind: "approval_changed", preview }
  if (code === "release_consent_required" && preview) {
    return { kind: "release_consent_required", preview }
  }
  if ((status === 400 || status === 409) && message) {
    return { kind: "message", message, isRetryable: false }
  }
  return { kind: "message", message: FALLBACK, isRetryable: true }
}
