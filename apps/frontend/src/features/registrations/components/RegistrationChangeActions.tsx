import { IconCalendarX, IconDots, IconPencil } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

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
    <div className="flex flex-wrap items-start gap-2">
      {registrationId ? (
        <Button
          className="max-w-full min-w-0 shrink whitespace-normal"
          variant="secondary"
          asChild
        >
          <Link
            to={ROUTES.myRegistrationEdit}
            params={{ registrationId }}
          >
            <IconPencil />
            Upravit přihlášku
          </Link>
        </Button>
      ) : (
        <Button
          className="max-w-full min-w-0 shrink whitespace-normal"
          variant="secondary"
        >
          <IconPencil />
          Upravit přihlášku
        </Button>
      )}
      {onCancelRegistration ? (
        <div className="ml-1 hidden md:block">
          <Button
            className="max-w-full min-w-0 shrink whitespace-normal"
            variant="ghost"
            onClick={onCancelRegistration}
          >
            <IconCalendarX />
            Zrušit účast
          </Button>
        </div>
      ) : null}
      {onCancelRegistration ? (
        <div className="md:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <IconDots aria-hidden />
                Další akce
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                className="min-h-11"
                variant="destructive"
                onSelect={onCancelRegistration}
              >
                <IconCalendarX aria-hidden />
                Zrušit účast
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}
    </div>
  )
}
