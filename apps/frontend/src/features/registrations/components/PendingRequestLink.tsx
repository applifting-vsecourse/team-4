import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { type ChangeTarget } from "@/features/registrations/hooks/useRegistrationChange"

/** Why a change waits: a participant's request is decided first (F10-1). */
export const PENDING_REQUEST = {
  own: "Vaše žádost o změnu čeká na schválení organizátora. Dokud není vyřízená, nelze přihlášku dál měnit.",
  managed:
    "Účastník mezitím požádal o změnu přihlášky. Nejdřív o žádosti rozhodněte v detailu přihlášky; rozepsané úpravy zůstanou v tomto formuláři.",
} as const

// The way to the request: the organizer decides it in the registration
// detail, the participant sees it there. It opens in a new tab, so the
// edits in this form stay.
export function PendingRequestLink({ target }: { target: ChangeTarget }) {
  return (
    <Button
      asChild
      variant="outline"
      size="sm"
    >
      {target.kind === "managed" ? (
        <Link
          to={ROUTES.registration}
          params={{
            organizationId: target.organizationId,
            eventId: target.eventId,
            registrationId: target.registrationId,
          }}
          target="_blank"
        >
          Rozhodnout o žádosti
        </Link>
      ) : (
        <Link
          to={ROUTES.myRegistration}
          params={{ registrationId: target.registrationId }}
          target="_blank"
        >
          Zobrazit žádost
        </Link>
      )}
    </Button>
  )
}
