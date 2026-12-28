import { IconMapPin } from "@tabler/icons-react"

import { PageHeader } from "@/components/PageHeader"
import { Badge } from "@/components/ui/badge"

import { type ParticipantRegistrationDetail } from "@/features/registrations/api/participantRegistrationSchemas"
import { RegistrationChangeActions } from "@/features/registrations/components/ParticipantRegistrationDetail/DetailHeader/RegistrationChangeActions"

type DetailHeaderProps = {
  registrationId: string
  registration: ParticipantRegistrationDetail
  hasConfirmedTerm: boolean
  onCancelRegistration: () => void
}

/** The event, its place and the participant's ways to change or cancel the registration. */
export function DetailHeader({
  registrationId,
  registration,
  hasConfirmedTerm,
  onCancelRegistration,
}: DetailHeaderProps) {
  const hasActions = !registration.isCancelled && (registration.canChange || hasConfirmedTerm)
  return (
    <PageHeader
      compactOnMobile
      title={registration.event.name}
      badge={
        registration.isCancelled ? <Badge variant="secondary">Odhlášená přihláška</Badge> : null
      }
      description={
        <p className="flex items-start gap-2">
          <IconMapPin
            aria-hidden
            className="mt-0.5 size-4 shrink-0"
          />
          <span className="wrap-break-word">{registration.event.location}</span>
        </p>
      }
      actions={
        hasActions ? (
          <RegistrationChangeActions
            registrationId={registrationId}
            {...(registration.canChange ? { onCancelRegistration } : {})}
          />
        ) : null
      }
    />
  )
}
