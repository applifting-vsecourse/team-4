import { IconSearch, IconX } from "@tabler/icons-react"

import { SECTIONS } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Money } from "@/components/Money"
import { RegistrationCell } from "@/components/RegistrationCell"
import { RegistrationNameCell } from "@/components/RegistrationNameCell"
import { SortableTableHead } from "@/components/SortableTableHead"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table"
import { formatCalendarDate } from "@/lib/date"
import { nextSort, type SortDirection } from "@/lib/sort"

import type { EventPayment } from "@/features/registrations/api/eventRegistrationSchemas"

type EventPaymentsTableProps = {
  organizationId: string
  eventId: string
  payments: EventPayment[]
  isLoading?: boolean
  isError?: boolean
  query?: string
  sort?: SortKey
  direction?: SortDirection
  onQueryChange?: (query: string) => void
  onSortChange?: (sort: SortKey, direction: SortDirection) => void
  onClear?: () => void
}

type SortKey = "date" | "participant" | "variableSymbol" | "amount"

const COLUMNS: { key: SortKey; label: string; isNumeric: boolean }[] = [
  { key: "date", label: "Datum", isNumeric: false },
  { key: "participant", label: "Účastník", isNumeric: false },
  { key: "variableSymbol", label: "Variabilní symbol", isNumeric: false },
  { key: "amount", label: "Částka", isNumeric: true },
]

function compare(a: EventPayment, b: EventPayment, key: SortKey) {
  switch (key) {
    case "date":
      return a.receivedOn.localeCompare(b.receivedOn)
    case "participant":
      return (
        a.registration.lastName.localeCompare(b.registration.lastName, "cs") ||
        a.registration.firstName.localeCompare(b.registration.firstName, "cs")
      )
    case "variableSymbol":
      return (a.registration.variableSymbol ?? "").localeCompare(
        b.registration.variableSymbol ?? "",
      )
    case "amount":
      return a.amountMinor - b.amountMinor
  }
}

// Received payments of the event, sortable by every column and newest first by
// default; each opens its registration. A payment through the QR link is marked
// as in the registration detail.
export function EventPaymentsTable({
  organizationId,
  eventId,
  payments,
  isLoading = false,
  isError = false,
  query = "",
  sort = "date",
  direction = "desc",
  onQueryChange,
  onSortChange,
  onClear,
}: EventPaymentsTableProps) {
  const search = query.trim().toLocaleLowerCase("cs")
  const filtered = payments.filter(({ registration }) =>
    `${registration.firstName} ${registration.lastName} ${registration.variableSymbol ?? ""}`
      .toLocaleLowerCase("cs")
      .includes(search),
  )
  const sign = direction === "asc" ? 1 : -1
  // Equal values keep the order the server sent (newest first).
  const sorted = [...filtered].sort((a, b) => sign * compare(a, b, sort))
  const isFilteredSearch = query.trim().length > 0

  if (isLoading) {
    return (
      <LoadingBlock
        label="Načítání přijatých plateb"
        className="space-y-2"
      >
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </LoadingBlock>
    )
  }
  if (isError) return <LoadError title="Přijaté platby se nepodařilo načíst" />
  if (payments.length === 0) {
    return (
      <EmptyState
        icon={IconSearch}
        title="Zatím žádné přijaté platby"
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field className="min-w-64 flex-1 sm:max-w-md">
          <FieldLabel htmlFor="event-payments-search">Hledat účastníka nebo VS</FieldLabel>
          <Input
            id="event-payments-search"
            role="searchbox"
            value={query}
            placeholder="Jméno nebo variabilní symbol"
            onChange={(event) => onQueryChange?.(event.currentTarget.value)}
          />
        </Field>
        {isFilteredSearch ? (
          <Button
            variant="outline"
            onClick={onClear}
          >
            <IconX aria-hidden />
            Zrušit hledání
          </Button>
        ) : null}
      </div>
      {sorted.length === 0 ? (
        <EmptyState
          icon={IconSearch}
          title="Žádné platby neodpovídají hledání"
          action={
            <Button
              variant="outline"
              onClick={onClear}
            >
              Zrušit hledání
            </Button>
          }
        />
      ) : (
        <Table containerLabel="Tabulka přijatých plateb">
          <TableHeader>
            <TableRow>
              {COLUMNS.map(({ key, label, isNumeric }) => (
                <SortableTableHead
                  key={key}
                  label={label}
                  isNumeric={isNumeric}
                  direction={sort === key ? direction : null}
                  onSort={() => {
                    const next = nextSort(
                      { key: sort, direction },
                      key,
                      key === "date" ? "desc" : "asc",
                    )
                    onSortChange?.(next.key, next.direction)
                  }}
                />
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map(({ registration, ...payment }) => {
              const link = {
                organizationId,
                eventId,
                registrationId: registration.id,
                section: SECTIONS.registrationPayments,
              }
              return (
                <TableRow key={payment.id}>
                  <RegistrationCell link={link}>
                    <span className="flex items-center gap-2">
                      {formatCalendarDate(payment.receivedOn)}
                      {payment.source === "qr_link" ? (
                        <Badge variant="secondary">QR platba</Badge>
                      ) : null}
                    </span>
                  </RegistrationCell>
                  <RegistrationNameCell
                    link={link}
                    firstName={registration.firstName}
                    lastName={registration.lastName}
                  />
                  <RegistrationCell link={link}>
                    <span className="font-mono tabular-nums">
                      {registration.variableSymbol ?? "—"}
                    </span>
                  </RegistrationCell>
                  <RegistrationCell
                    link={link}
                    isNumeric
                  >
                    <Money minor={payment.amountMinor} />
                  </RegistrationCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
