import { useState } from "react"
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"

import { FormError } from "@/components/FormError"
import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { RefreshButton } from "@/components/RefreshButton"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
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
import { StatementImportResult } from "@/features/payments/components/StatementImportResult"
import { useStatementImport } from "@/features/payments/hooks/useStatementImport"
import {
  eventPaymentsQueryOptions,
  eventRegistrationKeys,
  eventRegistrationsQueryOptions,
} from "@/features/registrations/api/eventRegistrationQueryOptions"
import { paymentFilterSchema } from "@/features/registrations/api/eventRegistrationSchemas"
import { EventPaymentsTable } from "@/features/registrations/components/EventPaymentsTable"
import { PaymentsSummary } from "@/features/registrations/components/PaymentsSummary"
import { RegistrationBalancesTable } from "@/features/registrations/components/RegistrationBalancesTable"

const tabs = ["registrations", "payments", "unmatched"] as const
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
  const eventBalances = (() => {
    const balances = overview.data?.balances ?? []
    const listed = registrations.data?.registrations ?? []
    if (listed.length === 0) return balances
    return listed.map((registration) => {
      const current = balances.find((balance) => balance.registration.id === registration.id)
      return (
        current ?? {
          registration: {
            id: registration.id,
            firstName: registration.firstName,
            lastName: registration.lastName,
            variableSymbol: null,
          },
          amountDueMinor: registration.amountDueMinor,
          paidMinor: registration.paidMinor,
          balanceMinor: registration.balanceMinor,
          paymentState: registration.paymentState,
        }
      )
    })
  })()
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: eventRegistrationKeys.event(organizationId, eventId),
      }),
      queryClient.invalidateQueries({
        queryKey: paymentKeys.transactions(organizationId, eventId),
      }),
    ])
  }
  const onPaymentsChanged = () => {
    void Promise.all([
      queryClient.invalidateQueries({
        queryKey: eventRegistrationKeys.event(organizationId, eventId),
      }),
      queryClient.invalidateQueries({
        queryKey: paymentKeys.transactions(organizationId, eventId),
      }),
    ])
  }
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
    if (file.size > MAX_STATEMENT_BYTES) {
      setFileError(TOO_LARGE)
      return
    }
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setFileError("Vyberte soubor ve formátu CSV.")
      return
    }
    setFileError(null)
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

      {statementImport.data ? (
        <div className="mt-4 space-y-3">
          <StatementImportResult result={statementImport.data} />
          {!unmatched.isPending && !unmatched.isError && unmatched.data.length > 0 ? (
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => updateSearch({ tab: "unmatched" })}
            >
              Zobrazit {unmatched.data.length} nespárovaných transakcí
            </Button>
          ) : !unmatched.isPending && !unmatched.isError ? (
            <p
              role="status"
              className="text-sm text-muted-foreground"
            >
              Import byl dokončen. Nečekají žádné nespárované transakce.
            </p>
          ) : null}
        </div>
      ) : null}
      {fileError || statementImport.isError ? (
        <div className="mt-3">
          <FormError
            title="Výpis nebyl naimportován"
            message={fileError ?? importErrorMessage(statementImport.error)}
          />
        </div>
      ) : null}

      <Tabs
        value={selectedTab}
        onValueChange={selectTab}
        variant="attached"
        className="mt-6 min-w-0"
      >
        <TabsList aria-label="Platby">
          <TabsTrigger value="registrations">Přihlášky</TabsTrigger>
          <TabsTrigger value="payments">Přijaté platby</TabsTrigger>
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
            sort={
              search.sort === "balance" ||
              search.sort === "variableSymbol" ||
              search.sort === "paymentState" ||
              search.sort === "amountDue" ||
              search.sort === "paid"
                ? search.sort
                : "participant"
            }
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
            sort={
              search.sort === "amount" ||
              search.sort === "participant" ||
              search.sort === "variableSymbol"
                ? search.sort
                : "date"
            }
            direction={search.direction ?? "desc"}
            onQueryChange={(q) => updateSearch({ q: q || undefined }, true)}
            onSortChange={(sort, direction) => updateSearch({ sort, direction })}
            onClear={() => updateSearch({ q: undefined })}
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
            sort={
              search.sort === "bookedOn" ||
              search.sort === "variableSymbol" ||
              search.sort === "counterparty" ||
              search.sort === "message" ||
              search.sort === "amount"
                ? search.sort
                : "bookedOn"
            }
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
