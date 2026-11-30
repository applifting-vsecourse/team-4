import { IconCalendarX, IconPencil } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

type RegistrationChangeActionsProps = {
  /** Without it the edit button is a plain one, as in the design preview. */
  registrationId?: string
  onCancelRegistration?: () => void
}

// Moje přihlášky → Detail přihlášky: manage an own registration. A pending
// change still allows access to management for independently saved wishes.
export function RegistrationChangeActions({
  registrationId,
  onCancelRegistration,
}: RegistrationChangeActionsProps) {
  return (
    <div className="flex items-start gap-2">
      {registrationId ? (
        <Button
          className="max-w-full min-w-0 shrink whitespace-normal"
          asChild
        >
          <Link
            to={ROUTES.myRegistrationEdit}
            params={{ registrationId }}
          >
            <IconPencil />
            Spravovat přihlášku
          </Link>
        </Button>
      ) : (
        <Button className="max-w-full min-w-0 shrink whitespace-normal">
          <IconPencil />
          Spravovat přihlášku
        </Button>
      )}
      {onCancelRegistration ? (
        <Button
          className="max-w-full min-w-0 shrink whitespace-normal"
          variant="outline"
          onClick={onCancelRegistration}
        >
          <IconCalendarX />
          Zrušit účast
        </Button>
      ) : null}
    </div>
  )
}
