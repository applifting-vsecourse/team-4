import { type ReactNode } from "react"

import { type RegistrationDetail } from "@/features/registrations/api/eventRegistrationSchemas"
import { AccommodationCard } from "@/features/registrations/components/AccommodationCard"

type OrganizerAccommodationCardProps = {
  registration: Pick<RegistrationDetail, "gender" | "genderOther" | "requiresManualAccommodation">
  /** Render inside the participant overview card rather than as a separate card. */
  isSection?: boolean
  /** Below the answer: the determination, from another feature. */
  determination?: ReactNode
  /** Beside the answer on a wide card: the roommate wishes. */
  wishes?: ReactNode
  /** Below everything: the rooms of the registration's terms. */
  placements?: ReactNode
}

// The participant's gender answer and the manual-accommodation notice. The
// answer is changed in Upravit přihlášku together with the rest of the
// registration.
export function OrganizerAccommodationCard({
  registration,
  isSection = false,
  determination,
  wishes,
  placements,
}: OrganizerAccommodationCardProps) {
  return (
    <AccommodationCard
      answer={{ gender: registration.gender, genderOther: registration.genderOther }}
      isManualAccommodation={registration.requiresManualAccommodation}
      isSection={isSection}
      beside={wishes}
      extra={
        determination || placements ? (
          <div className="space-y-4">
            {determination}
            {placements}
          </div>
        ) : undefined
      }
    />
  )
}
