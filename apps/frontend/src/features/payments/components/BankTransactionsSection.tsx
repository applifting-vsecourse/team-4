import { IconBuildingBank } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"

import { EmptyState } from "@/components/EmptyState"
import { FormError } from "@/components/FormError"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageSection } from "@/components/PageSection"
import type { SortDirection } from "@/components/SortableTableHead"
import { Skeleton } from "@/components/ui/skeleton"
import { readApiError } from "@/lib/apiError"

import { bankTransactionsQueryOptions } from "@/features/payments/api/paymentQueryOptions"
import type { StatementImport } from "@/features/payments/api/paymentSchemas"
import {
  BankTransactionsTable,
  type BankTransactionSort,
} from "@/features/payments/components/BankTransactionsTable"
import { StatementImportResult } from "@/features/payments/components/StatementImportResult"

const FAILED = "Výpis se nepodařilo naimportovat. Zkuste to prosím znovu."
export const MAX_STATEMENT_BYTES = 2 * 1024 * 1024
export const TOO_LARGE = "Výpis může mít nejvýše 2 MB."
const FILE_ERRORS = new Set(["statement_format", "statement_invalid", "statement_too_large"])

/** The server's message for a refused file; a generic one for a lost request. */
export const importErrorMessage = (error: unknown): string => {
  const { status, code, message } = readApiError(error)
  if (status === 413) return TOO_LARGE
  return message && code && FILE_ERRORS.has(code) ? message : FAILED
}

type BankTransactionsSectionProps = {
  organizationId: string
  eventId: string
  importResult?: StatementImport
  importError?: string | null
  /** Pairing a transaction records a received payment of the event. */
  onPaymentsChanged?: () => void
  sort?: BankTransactionSort
  direction?: SortDirection
  onSortChange: (sort: BankTransactionSort, direction: SortDirection) => void
}

// Správa akce → Platby: the import of a bank statement (F23) and the queue of
// transactions it could not pair by variable symbol, each to be paired with a
// registration by hand (F24). Paired transactions are received payments.
export function BankTransactionsSection({
  organizationId,
  eventId,
  importResult,
  importError,
  onPaymentsChanged,
  sort = "bookedOn",
  direction = "desc",
  onSortChange,
}: BankTransactionsSectionProps) {
  const transactions = useQuery(bankTransactionsQueryOptions(organizationId, eventId))

  return (
    <PageSection
      title="Nespárované transakce"
      isBusy={transactions.isFetching && !transactions.isPending}
    >
      <div className="space-y-4">
        {importError ? (
          <FormError
            title="Výpis nebyl naimportován"
            message={importError}
          />
        ) : null}
        {importResult ? <StatementImportResult result={importResult} /> : null}

        {transactions.isPending ? (
          <LoadingBlock
            label="Načítání transakcí"
            className="space-y-2"
          >
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </LoadingBlock>
        ) : transactions.isError && !transactions.data ? (
          <LoadError
            title="Transakce se nepodařilo načíst"
            isRetrying={transactions.isFetching}
            onRetry={transactions.refetch}
          />
        ) : transactions.data.length === 0 ? (
          <EmptyState
            icon={IconBuildingBank}
            title="Žádné nespárované transakce"
            description="Transakce, které se po importu nepodaří přiřadit automaticky, najdete zde. Import spustíte tlačítkem v záhlaví stránky."
          />
        ) : (
          <>
            {transactions.isRefetchError ? (
              <LoadError
                title="Aktualizace se nezdařila"
                shownFrom={transactions.dataUpdatedAt}
                isRetrying={transactions.isFetching}
                onRetry={transactions.refetch}
              />
            ) : null}
            <BankTransactionsTable
              organizationId={organizationId}
              eventId={eventId}
              transactions={transactions.data}
              sort={sort}
              direction={direction}
              onSortChange={onSortChange}
              onPaired={onPaymentsChanged}
            />
          </>
        )}
      </div>
    </PageSection>
  )
}
