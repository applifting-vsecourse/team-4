import { RegistrationCell } from "@/components/RegistrationCell"
import { RegistrationNameCell } from "@/components/RegistrationNameCell"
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
  /** On screen: the whole row opens the registration, as in the registration list. */
  registrationOf?: { organizationId: string; eventId: string }
}

// Who travels by the shared transport: name, phone and the note for this
// direction. Never payments or health data.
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
          <TableHead>Cestující společnou dopravou</TableHead>
          <TableHead>Telefon</TableHead>
          <TableHead>Poznámka</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {travellers.map((traveller) => {
          const phone = formatPhone(traveller.phone)
          if (registrationOf) {
            const link = { ...registrationOf, registrationId: traveller.registrationId }
            return (
              <TableRow key={traveller.registrationId}>
                {/* A long name or note wraps instead of pushing the phone out of view. */}
                <RegistrationNameCell
                  link={link}
                  firstName={traveller.firstName}
                  lastName={traveller.lastName}
                  canWrap
                />
                <RegistrationCell link={link}>{phone}</RegistrationCell>
                <RegistrationCell
                  link={link}
                  canWrap
                >
                  <span className="wrap-break-word">{traveller.note}</span>
                </RegistrationCell>
              </TableRow>
            )
          }
          return (
            <TableRow key={traveller.registrationId}>
              <TableCell className="whitespace-normal">
                {traveller.lastName} {traveller.firstName}
              </TableCell>
              <TableCell className="whitespace-nowrap">{phone}</TableCell>
              <TableCell className="wrap-break-word whitespace-normal">{traveller.note}</TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
