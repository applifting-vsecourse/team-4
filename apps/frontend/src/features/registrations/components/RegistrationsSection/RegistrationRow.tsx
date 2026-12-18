import { useRef } from "react"
import { IconDots } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { ParticipationBadge } from "@/components/ParticipationBadge"
import { PaymentStateBadge } from "@/components/PaymentStateBadge"
import { RegistrationCell } from "@/components/RegistrationCell"
import { RegistrationNameCell } from "@/components/RegistrationNameCell"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { TableCell, TableRow } from "@/components/ui/table"
import { formatPragueDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { type TermParticipation } from "@/lib/participation"

import { type RegistrationSummary } from "@/features/registrations/api/eventRegistrationSchemas"

type RegistrationRowProps = {
  link: { organizationId: string; eventId: string; registrationId: string }
  registration: RegistrationSummary
  status: TermParticipation
  /** Gets the row's menu button, where the focus returns when the dialog closes. */
  onRecordPayment: (trigger: HTMLElement | null) => void
}

export function RegistrationRow({
  link,
  registration,
  status,
  onRecordPayment,
}: RegistrationRowProps) {
  const name = `${registration.firstName} ${registration.lastName}`
  const menuRef = useRef<HTMLButtonElement>(null)
  const hasObligation = registration.paymentState !== "none"

  return (
    <TableRow>
      <RegistrationNameCell
        link={link}
        firstName={registration.firstName}
        lastName={registration.lastName}
        canWrap
      >
        <p className="text-xs text-muted-foreground">
          přijato {formatPragueDateTime(registration.receivedAt)}
        </p>
      </RegistrationNameCell>
      <RegistrationCell link={link}>
        <ParticipationBadge status={status} />
      </RegistrationCell>
      <RegistrationCell link={link}>
        <span className="-ml-2 inline-flex">
          <PaymentStateBadge state={registration.paymentState} />
        </span>
      </RegistrationCell>
      <RegistrationCell
        link={link}
        isNumeric
      >
        {hasObligation ? (
          <>
            <span className="block font-mono text-base font-semibold">
              {formatCzk(Math.max(registration.balanceMinor, 0))}
            </span>
            <span className="block text-xs text-muted-foreground">
              z {formatCzk(registration.amountDueMinor)}
            </span>
          </>
        ) : (
          "—"
        )}
      </RegistrationCell>
      <TableCell className="text-right">
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuRef}
              variant="ghost"
              size="icon"
              aria-label={`Akce přihlášky ${name}`}
            >
              <IconDots aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link
                to={ROUTES.registration}
                params={link}
              >
                Otevřít detail
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onRecordPayment(menuRef.current)}>
              Zaznamenat platbu
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={`mailto:${registration.email}`}>Napsat e-mail</a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}
