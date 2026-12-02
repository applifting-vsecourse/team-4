import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatPhone } from "@/lib/phone"

import type { Traveller } from "@/features/transport/api/transportSchemas"

type TravellersTableProps = {
  travellers: Traveller[]
  containerLabel?: string
  /** On paper: fixed columns, no scrolling. */
  isPrint?: boolean
  /** On screen: each name opens the registration (S5-T07-4). */
  registrationOf?: { organizationId: string; eventId: string }
}

// Who travels by the shared transport: name, phone and the note for this
// direction. Never payments or health data (S5-03).
export function TravellersTable({
  travellers,
  containerLabel,
  isPrint = false,
  registrationOf,
}: TravellersTableProps) {
  return (
    <Table
      containerLabel={containerLabel}
      className={isPrint ? "table-fixed" : undefined}
    >
      <TableHeader>
        <TableRow>
          <TableHead>Jméno</TableHead>
          <TableHead>Telefon</TableHead>
          <TableHead>Poznámka</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {travellers.map((traveller) => (
          <TableRow key={traveller.registrationId}>
            {/* A long name wraps instead of pushing the phone out of view. */}
            <TableCell className="whitespace-normal">
              {registrationOf ? (
                <Link
                  to={ROUTES.registration}
                  params={{ ...registrationOf, registrationId: traveller.registrationId }}
                  className="font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {traveller.lastName} {traveller.firstName}
                </Link>
              ) : (
                <>
                  {traveller.lastName} {traveller.firstName}
                </>
              )}
            </TableCell>
            <TableCell className="whitespace-nowrap">{formatPhone(traveller.phone)}</TableCell>
            <TableCell className="wrap-break-word whitespace-normal">{traveller.note}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
