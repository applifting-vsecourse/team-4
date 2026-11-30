import { IconBuilding, IconCheck, IconPlus, IconSelector } from "@tabler/icons-react"
import { Link, useNavigate, useParams } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { useOrganizations } from "@/features/organizations/hooks/useOrganizations"

// Switching is plain navigation: the active organization is the one in the URL. The menu is
// navigation, not a dialog, so it is non-modal and the page behind stays reachable.
export function OrganizationSwitcher() {
  const { organizations } = useOrganizations()
  const navigate = useNavigate()
  const { organizationId } = useParams({ strict: false })
  const active = organizations.find((organization) => organization.id === organizationId)

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          // The visible name stays part of the accessible one (WCAG 2.5.3).
          aria-label={`Přepnout organizaci: ${active?.name ?? "Organizace"}`}
          className="min-w-0 shrink"
        >
          <span className="truncate">{active?.name ?? "Organizace"}</span>
          <IconSelector aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-72"
      >
        <DropdownMenuLabel>Moje organizace</DropdownMenuLabel>
        {organizations.map((organization) => (
          <DropdownMenuItem
            key={organization.id}
            onSelect={() =>
              void navigate({
                to: ROUTES.organization,
                params: { organizationId: organization.id },
              })
            }
          >
            <IconBuilding aria-hidden />
            <span className="truncate">{organization.name}</span>
            {organization.id === active?.id ? (
              <IconCheck
                aria-label="Aktivní organizace"
                className="ml-auto size-4"
              />
            ) : null}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={ROUTES.newOrganization}>
            <IconPlus aria-hidden />
            Založit organizaci
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
