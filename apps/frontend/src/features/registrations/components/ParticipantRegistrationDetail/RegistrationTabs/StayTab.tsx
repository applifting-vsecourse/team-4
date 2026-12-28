import type { ReactNode } from "react"

import { SECTIONS } from "@/app/routes"
import { formatCalendarRange } from "@/lib/date"

import { type ParticipantRegistration } from "@/features/registrations/api/participantRegistrationSchemas"
import { DetailCard } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/DetailCard"
import { RegistrationTermStates } from "@/features/registrations/components/RegistrationTermStates"

type StayTabProps = {
  registration: ParticipantRegistration
  /** The own rooms of a confirmed term, owned by another feature. */
  renderRooms?: (registration: ParticipantRegistration, termId: string) => ReactNode
}

/** The registration's terms with their state and, once confirmed, the accommodation. */
export function StayTab({ registration, renderRooms }: StayTabProps) {
  return (
    <div className="min-w-0">
      <DetailCard
        id={SECTIONS.registrationTerms}
        title="Termíny"
      >
        <RegistrationTermStates
          compact
          terms={registration.terms.map((term) => ({
            id: term.termId,
            label: term.label,
            details: formatCalendarRange(term.startDate, term.endDate),
            state: term.status,
            accommodation:
              term.status === "confirmed"
                ? (renderRooms?.(registration, term.termId) ?? (
                    <span className="text-muted-foreground">
                      Údaje o ubytování nejsou dostupné.
                    </span>
                  ))
                : undefined,
          }))}
        />
      </DetailCard>
    </div>
  )
}
