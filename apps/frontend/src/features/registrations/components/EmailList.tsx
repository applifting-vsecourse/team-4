import { Badge } from "@/components/ui/badge"
import { formatPragueDateTime } from "@/lib/date"

import type { RegistrationEmail } from "@/features/registrations/api/eventRegistrationSchemas"
import {
  EMAIL_TYPE_LABELS,
  emailProblemText,
  emailStatusView,
} from "@/features/registrations/lib/emailDelivery"

export function EmailList({ emails }: { emails: RegistrationEmail[] }) {
  if (emails.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Účastníkovi zatím nebyl poslán žádný e-mail.</p>
    )
  }
  return (
    <ul className="divide-y divide-border text-sm">
      {emails.map((email) => {
        const status = emailStatusView(email)
        const problem = emailProblemText(email)
        return (
          <li
            key={email.id}
            className="space-y-1 py-3 first:pt-0 last:pb-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{EMAIL_TYPE_LABELS[email.type]}</p>
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>
            <p className="text-muted-foreground">
              <span className="break-all">{email.recipientEmail}</span> ·{" "}
              {formatPragueDateTime(email.updatedAt)}
            </p>
            {problem ? <p>{problem}</p> : null}
          </li>
        )
      })}
    </ul>
  )
}
