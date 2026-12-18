import { IconSquare, IconSquareCheck } from "@tabler/icons-react"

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
import { BoardingCell } from "@/features/transport/components/BoardingCell"
import type { Boarding } from "@/features/transport/lib/boarding"

type TravellersTableProps = {
  travellers: Traveller[]
  /** The journey the boarding marks belong to. */
  journey: Omit<Boarding, "registrationId">
  containerLabel?: string
  /** On paper: fixed columns, no scrolling, the saved marks and empty boxes to tick by hand. */
  isPrint?: boolean
  /** On screen: the whole row but the boarding mark opens the registration, as in the registration list. */
  registrationOf?: { organizationId: string; eventId: string }
}

// Who travels by the shared transport: whether they boarded, name, phone and
// the note for this direction. Never payments or health data.
export function TravellersTable({
  travellers,
  journey,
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
          {/* On screen the boxes speak for themselves and leave the width to the names and notes. */}
          {isPrint ? (
            <TableHead className="w-24">Nastoupil</TableHead>
          ) : (
            <TableHead>
              <span className="sr-only">Nastoupil</span>
            </TableHead>
          )}
          <TableHead>Cestující společnou dopravou</TableHead>
          <TableHead>Telefon</TableHead>
          <TableHead>Poznámka</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {travellers.map((traveller) => {
          const phone = formatPhone(traveller.phone)
          const name = `${traveller.firstName} ${traveller.lastName}`
          if (registrationOf) {
            const link = { ...registrationOf, registrationId: traveller.registrationId }
            return (
              <TableRow key={traveller.registrationId}>
                <BoardingCell
                  {...registrationOf}
                  boarding={{ ...journey, registrationId: traveller.registrationId }}
                  name={name}
                  isBoarded={traveller.isBoarded}
                />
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
          const Mark = traveller.isBoarded ? IconSquareCheck : IconSquare
          return (
            <TableRow key={traveller.registrationId}>
              <TableCell>
                <Mark
                  aria-label={traveller.isBoarded ? "Nastoupil" : "Nenastoupil"}
                  role="img"
                  className="size-5"
                />
              </TableCell>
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
