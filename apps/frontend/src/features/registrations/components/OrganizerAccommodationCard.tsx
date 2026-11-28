import { type ReactNode } from "react"

import { type RegistrationDetail } from "@/features/registrations/api/eventRegistrationSchemas"
import { AccommodationCard } from "@/features/registrations/components/AccommodationCard"

type OrganizerAccommodationCardProps = {
  registration: Pick<RegistrationDetail, "gender" | "genderOther" | "requiresManualAccommodation">
  /** Render inside the participant overview card rather than as a separate card. */
  isSection?: boolean
  /** Below the answer: the determination (S3-01), from another feature. */
  determination?: ReactNode
  /** Below everything: the roommate wishes (S4-05). */
  wishes?: ReactNode
}

// Správa akce → Přihlášky → Detail přihlášky (F64): the participant's gender
// answer and the manual-accommodation notice. The answer is changed in
// Upravit přihlášku together with the rest of the registration (F10-1).
export function OrganizerAccommodationCard({
  registration,
  isSection = false,
  determination,
  wishes,
}: OrganizerAccommodationCardProps) {
  return (
    <AccommodationCard
      answer={{ gender: registration.gender, genderOther: registration.genderOther }}
      isManualAccommodation={registration.requiresManualAccommodation}
      isSection={isSection}
      extra={
        determination || wishes ? (
          <div className="space-y-4">
            {determination}
            {wishes}
          </div>
        ) : undefined
      }
    />
  )
}
