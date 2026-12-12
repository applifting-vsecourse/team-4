import { formatPragueDateTime } from "@/lib/date"

import type { RegistrationEmail } from "@/features/registrations/api/eventRegistrationSchemas"

export const EMAIL_TYPE_LABELS: Record<RegistrationEmail["type"], string> = {
  registration_confirmation: "Potvrzení přihlášky",
  participant_magic_link: "Přihlašovací odkaz",
  participant_update: "Oznámení o změně",
}

const FAILURE_TEXTS: Record<NonNullable<RegistrationEmail["failureCode"]>, string> = {
  recipient_rejected: "Poskytovatel adresu příjemce odmítl.",
  provider_unavailable: "Poskytovatel zprávu nepřijal.",
  not_built: "Zprávu se nepodařilo připravit.",
  not_sent: "Zpráva nebyla předána poskytovateli.",
  abandoned: "Odesílání se nedokončilo.",
  unknown: "Důvod se nepodařilo určit.",
}

export type EmailStatusView = {
  label: string
  variant: "success" | "warning" | "destructive-subtle" | "muted"
}

/** "Předáno" is the provider taking the message, not a delivery to the mailbox. */
export function emailStatusView(email: RegistrationEmail): EmailStatusView {
  switch (email.status) {
    case "accepted":
      return { label: "Předáno poskytovateli", variant: "success" }
    case "failed":
      return { label: "Neodesláno", variant: "destructive-subtle" }
    case "sending":
      return { label: "Odesílá se", variant: "muted" }
    case "pending":
      return email.attempts > 0
        ? { label: "Čeká na opakování", variant: "warning" }
        : { label: "Čeká na odeslání", variant: "muted" }
  }
}

/** The safe explanation of a failed or retried message; null when nothing went wrong. */
export function emailProblemText(email: RegistrationEmail): string | null {
  if (!email.failureCode) return null
  const text = FAILURE_TEXTS[email.failureCode]
  return email.status === "pending" && email.nextAttemptAt
    ? `${text} Další pokus ${formatPragueDateTime(email.nextAttemptAt)}.`
    : text
}
