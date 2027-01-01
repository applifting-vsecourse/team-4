import { IconReceiptRefund } from "@tabler/icons-react"

import { SECTIONS } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Money } from "@/components/Money"
import { RegistrationCell } from "@/components/RegistrationCell"
import { RegistrationNameCell } from "@/components/RegistrationNameCell"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatCalendarDate } from "@/lib/date"

import type { EventRefund } from "@/features/registrations/api/eventRegistrationSchemas"

type EventRefundsTableProps = {
  organizationId: string
  eventId: string
  /** Newest first, as the server sends them. */
  refunds: EventRefund[]
  isLoading?: boolean
  isError?: boolean
}

// Provedené vratky of the event, newest first; each opens the payments of its
// registration, where it can be corrected or removed.
export function EventRefundsTable({
  organizationId,
  eventId,
  refunds,
  isLoading = false,
  isError = false,
}: EventRefundsTableProps) {
  if (isLoading) {
    return (
      <LoadingBlock
        label="Načítání vratek"
        className="space-y-2"
      >
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </LoadingBlock>
    )
  }
  if (isError) return <LoadError title="Vratky se nepodařilo načíst" />
  if (refunds.length === 0) {
    return (
      <EmptyState
        icon={IconReceiptRefund}
        title="Zatím žádné vratky"
        description="Vratku zaznamenáte v detailu přihlášky, v části Platby."
      />
    )
  }

  return (
    <Table containerLabel="Tabulka vratek">
      <TableHeader>
        <TableRow>
          <TableHead>Datum</TableHead>
          <TableHead>Účastník</TableHead>
          <TableHead className="text-right">Částka</TableHead>
          <TableHead>Poznámka</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {refunds.map(({ registration, ...refund }) => {
          const link = {
            organizationId,
            eventId,
            registrationId: registration.id,
            section: SECTIONS.registrationPayments,
          }
          return (
            <TableRow key={refund.id}>
              <RegistrationCell link={link}>
                {formatCalendarDate(refund.refundedOn)}
              </RegistrationCell>
              <RegistrationNameCell
                link={link}
                firstName={registration.firstName}
                lastName={registration.lastName}
              />
              <RegistrationCell
                link={link}
                isNumeric
              >
                <Money minor={refund.amountMinor} />
              </RegistrationCell>
              <RegistrationCell
                link={link}
                canWrap
              >
                <span className="text-muted-foreground">{refund.note ?? "—"}</span>
              </RegistrationCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
