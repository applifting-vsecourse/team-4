import { ParticipationBadge } from "@/components/ParticipationBadge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatCalendarRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type RegistrationDetail } from "@/features/registrations/api/eventRegistrationSchemas"

export function RegistrationTermList({ registration }: { registration: RegistrationDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Termíny</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border text-sm">
          {registration.terms.map((term) => (
            <li
              key={term.termId}
              className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
            >
              <div>
                <p className="font-semibold">{term.label}</p>
                <p className="text-muted-foreground">
                  {formatCalendarRange(term.startDate, term.endDate)} · {formatCzk(term.priceMinor)}
                </p>
              </div>
              <ParticipationBadge status={term.status} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
