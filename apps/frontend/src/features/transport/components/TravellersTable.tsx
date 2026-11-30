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
}

// Who travels by the shared transport: name, phone and the note for this
// direction. Never payments or health data (S5-03).
export function TravellersTable({
  travellers,
  containerLabel,
  isPrint = false,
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
            <TableCell>
              {traveller.lastName} {traveller.firstName}
            </TableCell>
            <TableCell className="whitespace-nowrap">{formatPhone(traveller.phone)}</TableCell>
            <TableCell className="whitespace-normal">{traveller.note}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
