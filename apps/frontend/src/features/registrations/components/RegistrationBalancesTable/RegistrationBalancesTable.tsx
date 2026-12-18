import { IconSearch } from "@tabler/icons-react"
import { createPortal } from "react-dom"

import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { SortableTableHead } from "@/components/SortableTableHead"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table"
import { type SortDirection } from "@/lib/sort"

import type { RegistrationBalance } from "@/features/registrations/api/eventRegistrationSchemas"
import { RegistrationBalanceRow } from "@/features/registrations/components/RegistrationBalancesTable/RegistrationBalanceRow"
import { RegistrationBalancesFilters } from "@/features/registrations/components/RegistrationBalancesTable/RegistrationBalancesFilters"
import { useStickyPaymentsHeader } from "@/features/registrations/hooks/useStickyPaymentsHeader"
import {
  selectBalances,
  type BalanceFilter,
  type BalanceSort,
} from "@/features/registrations/lib/registrationBalances"

type Props = {
  organizationId: string
  eventId: string
  balances: RegistrationBalance[]
  isLoading: boolean
  isError: boolean
  query: string
  status: BalanceFilter
  sort: BalanceSort
  direction: SortDirection
  onQueryChange: (value: string) => void
  onStatusChange: (value: BalanceFilter) => void
  onSort: (key: BalanceSort, direction: SortDirection) => void
  onClear: () => void
}

const COLUMNS: { key: BalanceSort; label: string; isNumeric?: boolean; className?: string }[] = [
  { key: "participant", label: "Účastník" },
  { key: "variableSymbol", label: "Variabilní symbol" },
  { key: "paymentState", label: "Stav platby" },
  { key: "amountDue", label: "K úhradě celkem", isNumeric: true, className: "min-w-44" },
  { key: "paid", label: "Zaplaceno", isNumeric: true },
  { key: "balance", label: "Zbývá zaplatit", isNumeric: true, className: "min-w-44" },
]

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
  const { rows, isFiltered } = selectBalances(balances, { query, status, sort, direction })
  const { tableRef, stickyHeaderRef, isStickyHeaderVisible } = useStickyPaymentsHeader(
    `${direction}:${isError}:${isLoading}:${rows.length}:${sort}`,
  )

  return (
    <div className="space-y-4">
      <RegistrationBalancesFilters
        query={query}
        status={status}
        isFiltered={isFiltered}
        onQueryChange={onQueryChange}
        onStatusChange={onStatusChange}
        onClear={onClear}
      />
      {isError ? (
        <LoadError title="Platební přehled se nepodařilo načíst" />
      ) : isLoading ? (
        <LoadingBlock
          label="Načítání přihlášek"
          className="space-y-2"
        >
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </LoadingBlock>
      ) : balances.length === 0 && !isFiltered ? (
        <EmptyState
          icon={IconSearch}
          title="Zatím nejsou evidované žádné platební povinnosti"
        />
      ) : rows.length === 0 ? (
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
        <Table
          ref={tableRef}
          containerLabel="Tabulka sald přihlášek"
        >
          <TableHeader>
            <TableRow>
              {COLUMNS.map((column) => (
                <SortableTableHead
                  key={column.key}
                  label={column.label}
                  className={column.className}
                  isNumeric={column.isNumeric}
                  direction={sort === column.key ? direction : null}
                  onSort={() =>
                    onSort(
                      column.key,
                      sort === column.key ? (direction === "asc" ? "desc" : "asc") : "asc",
                    )
                  }
                />
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((balance) => (
              <RegistrationBalanceRow
                key={balance.registration.id}
                organizationId={organizationId}
                eventId={eventId}
                balance={balance}
              />
            ))}
          </TableBody>
        </Table>
      )}
      {createPortal(
        <div
          ref={stickyHeaderRef}
          aria-hidden="true"
          inert
          data-visible={isStickyHeaderVisible}
          className="payments-sticky-header print:hidden"
        />,
        document.body,
      )}
    </div>
  )
}
