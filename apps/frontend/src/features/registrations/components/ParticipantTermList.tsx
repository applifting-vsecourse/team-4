import { Money } from "@/components/Money"
import { ParticipationBadge } from "@/components/ParticipationBadge"
import { formatCalendarRange } from "@/lib/date"
import { cn } from "@/lib/utils"

import { type ParticipantTerm } from "@/features/registrations/api/participantRegistrationSchemas"

// Every selected term with its own status, so a mixed registration reads the
// same as any other (S2-14).
export function ParticipantTermList({
  terms,
  compact: isCompact = false,
}: {
  terms: ParticipantTerm[]
  compact?: boolean
}) {
  return (
    <ul
      className={cn("text-sm", isCompact ? "w-fit max-w-full space-y-2" : "divide-y divide-border")}
    >
      {terms.map((term) => (
        <li
          key={term.termId}
          className={cn(
            "flex justify-between",
            isCompact
              ? "items-start justify-start gap-3"
              : "flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0",
          )}
        >
          <div className={cn("min-w-0", isCompact && "flex-1")}>
            <p className="font-medium wrap-break-word">{term.label}</p>
            <p className="text-muted-foreground">
              {formatCalendarRange(term.startDate, term.endDate)}
              {!isCompact ? (
                <>
                  {" · "}
                  <Money minor={term.priceMinor} />
                </>
              ) : null}
            </p>
          </div>
          {isCompact ? (
            <div className="shrink-0">
              <ParticipationBadge status={term.status} />
            </div>
          ) : (
            <ParticipationBadge status={term.status} />
          )}
        </li>
      ))}
    </ul>
  )
}
