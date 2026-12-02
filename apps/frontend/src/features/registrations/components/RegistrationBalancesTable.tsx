import { IconSearch, IconX } from "@tabler/icons-react"

import { SECTIONS } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Money } from "@/components/Money"
import { PAYMENT_FILTER_OPTIONS, PaymentStateBadge } from "@/components/PaymentStateBadge"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"

import type {
  PaymentFilter,
  RegistrationBalance,
} from "@/features/registrations/api/eventRegistrationSchemas"
import {
  RegistrationCell,
  RegistrationNameCell,
} from "@/features/registrations/components/RegistrationRowLink"
import {
  SortableTableHead,
  type SortDirection,
} from "@/features/registrations/components/SortableTableHead"

type Filter = "all" | PaymentFilter
type Sort = "participant" | "balance"

type Props = {
  organizationId: string
  eventId: string
  balances: RegistrationBalance[]
  isLoading: boolean
  isError: boolean
  query: string
  status: Filter
  sort: Sort
  direction: SortDirection
  onQueryChange: (value: string) => void
  onStatusChange: (value: Filter) => void
  onSort: (key: Sort, direction: SortDirection) => void
  onClear: () => void
}

const [OWING_FILTER, PAID_FILTER, OVERPAID_FILTER, NONE_FILTER] = PAYMENT_FILTER_OPTIONS

const STATUS_LABELS: Record<Filter, string> = {
  all: "Všechny",
  none: NONE_FILTER.label,
  owing: OWING_FILTER.label,
  paid: PAID_FILTER.label,
  overpaid: OVERPAID_FILTER.label,
}

export function RegistrationBalancesTable({
  organizationId,
  eventId,
  balances,
  isLoading,
  isError,
  query,
  status,
  sort,
  direction,
  onQueryChange,
  onStatusChange,
  onSort,
  onClear,
}: Props) {
  const normalizedQuery = query.trim().toLocaleLowerCase("cs")
  const rows = balances
    .filter(({ registration, paymentState, balanceMinor }) => {
      const doesMatchQuery =
        !normalizedQuery ||
        `${registration.firstName} ${registration.lastName} ${registration.variableSymbol ?? ""}`
          .toLocaleLowerCase("cs")
          .includes(normalizedQuery)
      const doesMatchStatus =
        status === "all" || (status === "owing" ? balanceMinor > 0 : paymentState === status)
      return doesMatchQuery && doesMatchStatus
    })
    .sort((a, b) => {
      const comparison =
        sort === "balance"
          ? a.balanceMinor - b.balanceMinor
          : a.registration.lastName.localeCompare(b.registration.lastName, "cs") ||
            a.registration.firstName.localeCompare(b.registration.firstName, "cs")
      return direction === "asc" ? comparison : -comparison
    })
  const isFiltered = Boolean(normalizedQuery || status !== "all")

  if (isLoading) {
    return (
      <LoadingBlock
        label="Načítání přihlášek"
        className="space-y-2"
      >
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </LoadingBlock>
    )
  }
  if (isError) return <LoadError title="Platební přehled se nepodařilo načíst" />
  if (balances.length === 0 && !isFiltered) {
    return (
      <EmptyState
        icon={IconSearch}
        title="Zatím nejsou evidované žádné platební povinnosti"
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field className="min-w-64 flex-1 sm:max-w-sm">
          <FieldLabel htmlFor="payment-registration-search">Hledat účastníka</FieldLabel>
          <Input
            id="payment-registration-search"
            role="searchbox"
            value={query}
            placeholder="Jméno nebo variabilní symbol"
            onChange={(event) => onQueryChange(event.currentTarget.value)}
          />
        </Field>
        <Field className="w-full sm:w-auto">
          <FieldLabel htmlFor="payment-registration-status">Stav platby</FieldLabel>
          <Select
            value={status}
            onValueChange={(value) => onStatusChange(value as Filter)}
          >
            <SelectTrigger
              id="payment-registration-status"
              className="min-w-52"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(["all", ...PAYMENT_FILTER_OPTIONS.map(({ value }) => value)] as Filter[]).map(
                (key) => (
                  <SelectItem
                    key={key}
                    value={key}
                  >
                    {STATUS_LABELS[key]}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </Field>
        {isFiltered ? (
          <Button
            variant="outline"
            onClick={onClear}
          >
            <IconX aria-hidden />
            Zrušit filtr
          </Button>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={IconSearch}
          title="Žádné přihlášky neodpovídají výběru"
          action={
            <Button
              variant="outline"
              onClick={onClear}
            >
              Zrušit filtr
            </Button>
          }
        />
      ) : (
        <Table containerLabel="Tabulka sald přihlášek">
          <TableHeader>
            <TableRow>
              <SortableTableHead
                label="Účastník"
                direction={sort === "participant" ? direction : null}
                onSort={() =>
                  onSort(
                    "participant",
                    sort === "participant" ? (direction === "asc" ? "desc" : "asc") : "asc",
                  )
                }
              />
              <TableHead className="whitespace-nowrap">Variabilní symbol</TableHead>
              <TableHead>Stav platby</TableHead>
              <TableHead className="text-right whitespace-nowrap">Celkem</TableHead>
              <TableHead className="text-right whitespace-nowrap">Zaplaceno</TableHead>
              <SortableTableHead
                label="Zůstatek"
                isNumeric
                direction={sort === "balance" ? direction : null}
                onSort={() =>
                  onSort(
                    "balance",
                    sort === "balance" ? (direction === "asc" ? "desc" : "asc") : "asc",
                  )
                }
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ registration, ...balance }) => {
              const link = {
                organizationId,
                eventId,
                registrationId: registration.id,
                section: SECTIONS.registrationPayments,
              }
              return (
                <TableRow key={registration.id}>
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
                  <RegistrationCell link={link}>
                    <PaymentStateBadge state={balance.paymentState} />
                  </RegistrationCell>
                  <RegistrationCell
                    link={link}
                    isNumeric
                  >
                    <Money minor={balance.amountDueMinor} />
                  </RegistrationCell>
                  <RegistrationCell
                    link={link}
                    isNumeric
                  >
                    <Money minor={balance.paidMinor} />
                  </RegistrationCell>
                  <RegistrationCell
                    link={link}
                    isNumeric
                  >
                    <span className={balance.balanceMinor < 0 ? "text-warning" : undefined}>
                      {balance.balanceMinor < 0 ? (
                        <span className="sr-only">Přeplatek </span>
                      ) : null}
                      <Money
                        minor={balance.balanceMinor}
                        isEmphasised
                      />
                    </span>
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
