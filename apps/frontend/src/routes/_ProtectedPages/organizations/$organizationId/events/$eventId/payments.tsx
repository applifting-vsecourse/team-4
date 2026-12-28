import { useState } from "react"
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"

import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { RefreshButton } from "@/components/RefreshButton"
import { Seo } from "@/components/Seo"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { WorkspacePage } from "@/components/WorkspacePage"

import { useSession } from "@/features/auth/hooks/useSession"
import { eventQueryOptions } from "@/features/events/api/eventQueryOptions"
import { organizationQueryOptions } from "@/features/organizations/api/organizationQueryOptions"
import { BackToEventsButton } from "@/features/organizations/components/BackToEventsButton"
import {
  bankTransactionsQueryOptions,
  paymentKeys,
} from "@/features/payments/api/paymentQueryOptions"
import {
  BankTransactionsSection,
  importErrorMessage,
  MAX_STATEMENT_BYTES,
  TOO_LARGE,
} from "@/features/payments/components/BankTransactionsSection"
import { StatementImportButton } from "@/features/payments/components/StatementImportButton"
import { StatementImportFeedback } from "@/features/payments/components/StatementImportFeedback"
import { useStatementImport } from "@/features/payments/hooks/useStatementImport"
import {
  eventPaymentsQueryOptions,
  eventRegistrationKeys,
  eventRegistrationsQueryOptions,
} from "@/features/registrations/api/eventRegistrationQueryOptions"
import { paymentFilterSchema } from "@/features/registrations/api/eventRegistrationSchemas"
import { EventPaymentsTable } from "@/features/registrations/components/EventPaymentsTable/EventPaymentsTable"
import { EventRefundsTable } from "@/features/registrations/components/EventRefundsTable/EventRefundsTable"
import { PaymentsSummary } from "@/features/registrations/components/PaymentsSummary/PaymentsSummary"
import { RegistrationBalancesTable } from "@/features/registrations/components/RegistrationBalancesTable/RegistrationBalancesTable"
import { mergeEventBalances } from "@/features/registrations/lib/registrationBalances"

const tabs = ["registrations", "payments", "refunds", "unmatched"] as const
const sortKeys = [
  "participant",
  "balance",
  "date",
  "amount",
  "variableSymbol",
  "paymentState",
  "amountDue",
  "paid",
  "bookedOn",
  "counterparty",
  "message",
] as const
type SortKey = (typeof sortKeys)[number]
const BALANCE_SORTS = [
  "participant",
  "balance",
  "variableSymbol",
  "paymentState",
  "amountDue",
  "paid",
] as const
const PAYMENT_SORTS = ["date", "amount", "participant", "variableSymbol"] as const
const TRANSACTION_SORTS = [
  "bookedOn",
  "variableSymbol",
  "counterparty",
  "message",
  "amount",
] as const

// The tabs share one `sort` in the URL; each reads only the keys its table knows.
function pickSort<T extends SortKey>(
  sort: SortKey | undefined,
  allowed: readonly T[],
  fallback: T,
) {
  return allowed.find((key) => key === sort) ?? fallback
}

function statementFileError(file: File) {
  if (file.size > MAX_STATEMENT_BYTES) return TOO_LARGE
  if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
    return "Vyberte soubor ve formátu CSV."
  }
  return null
}

const paymentFilter = z.union([z.literal("all"), paymentFilterSchema])
const searchSchema = z.object({
  tab: z.enum(tabs).optional().catch(undefined),
  q: z.string().max(120).optional().catch(undefined),
  status: paymentFilter.optional().catch(undefined),
  sort: z.enum(sortKeys).optional().catch(undefined),
  direction: z.enum(["asc", "desc"]).optional().catch(undefined),
})

export const Route = createFileRoute(
  "/_ProtectedPages/organizations/$organizationId/events/$eventId/payments",
)({
  validateSearch: searchSchema,
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(organizationQueryOptions(params.organizationId)),
      context.queryClient.ensureQueryData(eventQueryOptions(params.organizationId, params.eventId)),
    ]),
  component: PaymentsPage,
  errorComponent: Unavailable,
})

function PaymentsPage() {
  const { organizationId, eventId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const { data: event } = useSuspenseQuery(eventQueryOptions(organizationId, eventId))
  const queryClient = useQueryClient()
  const overview = useQuery(eventPaymentsQueryOptions(organizationId, eventId))
  const registrations = useQuery(eventRegistrationsQueryOptions(organizationId, eventId, {}))
  const unmatched = useQuery(bankTransactionsQueryOptions(organizationId, eventId))
  const [fileError, setFileError] = useState<string | null>(null)
  const selectedTab = search.tab ?? "registrations"
  const eventBalances = mergeEventBalances(
    overview.data?.balances ?? [],
    registrations.data?.registrations ?? [],
  )
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: eventRegistrationKeys.event(organizationId, eventId),
      }),
      queryClient.invalidateQueries({
        queryKey: paymentKeys.transactions(organizationId, eventId),
      }),
    ])
  const onPaymentsChanged = () => void refresh()
  const statementImport = useStatementImport(organizationId, eventId, onPaymentsChanged)
  const updateSearch = (updates: Partial<typeof search>, isReplace = false) =>
    void navigate({
      search: (previous) => ({ ...previous, ...updates }),
      resetScroll: false,
      replace: isReplace,
    })
  const selectTab = (value: string) => {
    if (tabs.includes(value as (typeof tabs)[number])) {
      updateSearch({ tab: value as (typeof tabs)[number] })
    }
  }
  const importFile = (file: File) => {
    statementImport.reset()
    const refusal = statementFileError(file)
    setFileError(refusal)
    if (refusal) return
    updateSearch({ tab: "unmatched" })
    statementImport.mutate(file)
  }

  return (
    <WorkspacePage>
      <Seo title={`Platby – ${event.name}`} />
      <PageHeader
        title="Platby"
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <RefreshButton
              isRefreshing={overview.isFetching || unmatched.isFetching}
              onRefresh={refresh}
            />
            <StatementImportButton
              isPending={statementImport.isPending}
              onSelect={importFile}
            />
          </div>
        }
      />

      <PaymentsSummary
        overview={overview.data}
        unmatched={unmatched.data}
        isOverviewPending={overview.isPending}
        isUnmatchedPending={unmatched.isPending}
        isOverviewError={overview.isError && !overview.data}
        isUnmatchedError={unmatched.isError && !unmatched.data}
        onShowDebtors={() => updateSearch({ tab: "registrations", status: "owing", q: undefined })}
        onShowOverpayments={() =>
          updateSearch({ tab: "registrations", status: "overpaid", q: undefined })
        }
        onShowUnmatched={() => updateSearch({ tab: "unmatched" })}
      />
      {overview.isRefetchError || unmatched.isRefetchError || registrations.isError ? (
        <p
          role="alert"
          className="mt-3 text-sm text-destructive"
        >
          {overview.isRefetchError || unmatched.isRefetchError
            ? "Aktualizace se nezdařila. Zobrazená data zůstávají z posledního úspěšného načtení."
            : "Přihlášky se nepodařilo načíst. Některé finanční pozice mohou chybět."}
        </p>
      ) : null}

      <StatementImportFeedback
        result={statementImport.data}
        unmatchedCount={
          !unmatched.isPending && !unmatched.isError ? unmatched.data.length : undefined
        }
        error={
          fileError ?? (statementImport.isError ? importErrorMessage(statementImport.error) : null)
        }
        onShowUnmatched={() => updateSearch({ tab: "unmatched" })}
      />

      <Tabs
        value={selectedTab}
        onValueChange={selectTab}
        variant="attached"
        className="mt-6 min-w-0"
      >
        <TabsList aria-label="Platby">
          <TabsTrigger value="registrations">Přihlášky</TabsTrigger>
          <TabsTrigger value="payments">Přijaté platby</TabsTrigger>
          <TabsTrigger value="refunds">
            Vratky
            {overview.data && overview.data.refunds.length > 0
              ? ` (${overview.data.refunds.length})`
              : ""}
          </TabsTrigger>
          <TabsTrigger value="unmatched">
            Nespárované transakce
            {unmatched.data ? unmatched.data.length > 0 && ` (${unmatched.data.length})` : ""}
          </TabsTrigger>
        </TabsList>
        <TabsContent
          value="registrations"
          forceMount
          className="min-w-0 data-[state=inactive]:hidden"
        >
          <RegistrationBalancesTable
            organizationId={organizationId}
            eventId={eventId}
            balances={eventBalances}
            isLoading={overview.isPending || registrations.isPending}
            isError={
              registrations.isError && !registrations.data && overview.isError && !overview.data
            }
            query={search.q ?? ""}
            status={search.status ?? "all"}
            sort={pickSort(search.sort, BALANCE_SORTS, "participant")}
            direction={search.direction ?? "asc"}
            onQueryChange={(q) => updateSearch({ q: q || undefined }, true)}
            onStatusChange={(status) =>
              updateSearch({ status: status === "all" ? undefined : status })
            }
            onSort={(sort, direction) => updateSearch({ sort, direction })}
            onClear={() => updateSearch({ q: undefined, status: undefined })}
          />
        </TabsContent>
        <TabsContent
          value="payments"
          forceMount
          className="min-w-0 data-[state=inactive]:hidden"
        >
          <EventPaymentsTable
            organizationId={organizationId}
            eventId={eventId}
            payments={overview.data?.payments ?? []}
            isLoading={overview.isPending}
            isError={overview.isError && !overview.data}
            query={search.q ?? ""}
            sort={pickSort(search.sort, PAYMENT_SORTS, "date")}
            direction={search.direction ?? "desc"}
            onQueryChange={(q) => updateSearch({ q: q || undefined }, true)}
            onSortChange={(sort, direction) => updateSearch({ sort, direction })}
            onClear={() => updateSearch({ q: undefined })}
          />
        </TabsContent>
        <TabsContent
          value="refunds"
          forceMount
          className="min-w-0 data-[state=inactive]:hidden"
        >
          <EventRefundsTable
            organizationId={organizationId}
            eventId={eventId}
            refunds={overview.data?.refunds ?? []}
            isLoading={overview.isPending}
            isError={overview.isError && !overview.data}
          />
        </TabsContent>
        <TabsContent
          value="unmatched"
          forceMount
          className="min-w-0 data-[state=inactive]:hidden"
        >
          <BankTransactionsSection
            organizationId={organizationId}
            eventId={eventId}
            importResult={undefined}
            onPaymentsChanged={onPaymentsChanged}
            importError={null}
            sort={pickSort(search.sort, TRANSACTION_SORTS, "bookedOn")}
            direction={search.direction ?? "desc"}
            onSortChange={(sort, direction) => updateSearch({ sort, direction })}
          />
        </TabsContent>
      </Tabs>
    </WorkspacePage>
  )
}

function Unavailable() {
  const { user } = useSession()
  const { organizationId } = Route.useParams()
  return (
    <WorkspacePage>
      <PageHeader title="Platby" />
      <RecordUnavailable
        action={
          <BackToEventsButton
            organizationId={organizationId}
            userId={user?.id}
          />
        }
      />
    </WorkspacePage>
  )
}
