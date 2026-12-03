import { useRef, useState } from "react"
import { IconClipboardList, IconDots, IconX, IconZoomCancel } from "@tabler/icons-react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageSection } from "@/components/PageSection"
import { ParticipationBadge } from "@/components/ParticipationBadge"
import { PaymentStateBadge } from "@/components/PaymentStateBadge"
import { RefreshButton } from "@/components/RefreshButton"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatPragueDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { type TermParticipation } from "@/lib/participation"
import { normalizeSearch } from "@/lib/search"

import { eventRegistrationsQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import {
  type RegistrationFilter,
  type RegistrationSummary,
} from "@/features/registrations/api/eventRegistrationSchemas"
import { RecordPaymentDialog } from "@/features/registrations/components/RecordPaymentDialog"
import { RegistrationFilters } from "@/features/registrations/components/RegistrationFilters"
import {
  RegistrationCell,
  RegistrationNameCell,
} from "@/features/registrations/components/RegistrationRowLink"

type ListTerm = { id: string; label: string; capacity?: number }

type RegistrationsSectionProps = {
  organizationId: string
  eventId: string
  /** Terms of the event in their order: the term filter and the groups of the table. */
  terms: ListTerm[]
  filter: RegistrationFilter
  onFilterChange: (filter: RegistrationFilter) => void
}

// The registrations of one event in brand G (S2-11, S5-T03-2): the filters in a
// card beside the table, the rows grouped by term, oldest first. "Aktualizovat"
// reloads with the same filters; a failed reload keeps the last list and says
// so, and a failed first load is never shown as an empty one.
export function RegistrationsSection({
  organizationId,
  eventId,
  terms,
  filter,
  onFilterChange,
}: RegistrationsSectionProps) {
  // Another filter keeps the previous rows until its own arrive, so the page
  // does not shrink and move the organizer away from the filters (S4-01).
  const query = useQuery({
    ...eventRegistrationsQueryOptions(organizationId, eventId, filter),
    placeholderData: keepPreviousData,
  })
  const { data } = query

  return (
    <PageSection
      title="Seznam přihlášek"
      className="@container/registrations"
      isBusy={query.isFetching}
      actions={
        <RefreshButton
          isRefreshing={query.isFetching}
          onRefresh={() => query.refetch()}
        />
      }
    >
      {/* The panel, rather than the viewport, must have room for both filters and the table. */}
      <div className="flex flex-col items-start gap-6 @5xl/registrations:flex-row">
        <div className="w-full @5xl/registrations:w-60 @5xl/registrations:shrink-0">
          <RegistrationFilters
            terms={terms}
            filter={filter}
            onChange={onFilterChange}
          />
        </div>
        <div className="w-full min-w-0 flex-1 space-y-4">
          {query.isError ? (
            <LoadError
              shownFrom={data ? query.dataUpdatedAt : undefined}
              isRetrying={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : null}
          {data ? (
            <RegistrationsResult
              organizationId={organizationId}
              eventId={eventId}
              terms={terms}
              total={data.total}
              registrations={data.registrations}
              filter={filter}
              onClearFilters={() => onFilterChange({})}
            />
          ) : query.isPending ? (
            <LoadingBlock
              label="Načítání přihlášek"
              className="space-y-2"
            >
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </LoadingBlock>
          ) : null}
          {data && !query.isError ? (
            <p className="text-sm text-muted-foreground">
              Aktualizováno {formatPragueDateTime(new Date(query.dataUpdatedAt).toISOString())}
            </p>
          ) : null}
        </div>
      </div>
    </PageSection>
  )
}

type RegistrationsResultProps = {
  organizationId: string
  eventId: string
  terms: ListTerm[]
  total: number
  registrations: RegistrationSummary[]
  filter: RegistrationFilter
  onClearFilters: () => void
}

type Row = { registration: RegistrationSummary; status: TermParticipation }

function RegistrationsResult({
  organizationId,
  eventId,
  terms,
  total,
  registrations,
  filter,
  onClearFilters,
}: RegistrationsResultProps) {
  // The last payment stays mounted after closing, so the dialog can animate out
  // and hand the focus back to the row's menu it came from.
  const [payment, setPayment] = useState<{ registrationId: string; trigger: HTMLElement | null }>()
  const [isPaying, setIsPaying] = useState(false)
  const normalizedQuery = normalizeSearch(filter.q)
  const shown = registrations.filter((registration) => {
    const doesMatchQuery =
      !normalizedQuery ||
      normalizeSearch(
        `${registration.firstName} ${registration.lastName} ${registration.email}`,
      ).includes(normalizedQuery)
    const doesMatchPayment =
      !filter.payment ||
      (filter.payment === "owing"
        ? registration.balanceMinor > 0
        : registration.paymentState === filter.payment)
    return doesMatchQuery && doesMatchPayment
  })
  const isFiltered = Boolean(filter.termId ?? filter.status ?? filter.payment ?? normalizedQuery)

  // One group per term; a registration appears in each of its terms. Under a
  // status filter only the terms in that status are rows.
  const groups = terms
    .filter((term) => !filter.termId || term.id === filter.termId)
    .map((term) => ({
      term,
      rows: shown.flatMap((registration): Row[] =>
        registration.terms
          .filter(
            (entry) =>
              entry.termId === term.id && (!filter.status || entry.status === filter.status),
          )
          .map((entry) => ({ registration, status: entry.status })),
      ),
    }))
    .filter((group) => group.rows.length > 0)

  if (total === 0) {
    return (
      <EmptyState
        icon={IconClipboardList}
        title="Tato akce zatím nemá žádné přihlášky"
      />
    )
  }

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={IconZoomCancel}
        title="Žádná přihláška neodpovídá filtrům"
        action={
          <Button
            variant="outline"
            onClick={onClearFilters}
          >
            <IconX />
            Zrušit filtry
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        Zobrazeno {shown.length} z {total} · od nejstarší přihlášky
      </p>
      <Table containerLabel="Tabulka přihlášek">
        <TableHeader>
          <TableRow>
            <TableHead>Účastník</TableHead>
            <TableHead className="whitespace-nowrap">Stav účasti</TableHead>
            <TableHead className="whitespace-nowrap">Stav platby</TableHead>
            <TableHead className="text-right whitespace-nowrap">Zbývá zaplatit</TableHead>
            <TableHead>
              <span className="sr-only">Akce</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        {groups.map(({ term, rows }) => (
          <TableBody key={term.id}>
            <TableRow>
              <TableHead
                colSpan={5}
                scope="colgroup"
              >
                <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="text-foreground">{term.label}</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {groupSummary(term, rows, isFiltered)}
                  </span>
                </span>
              </TableHead>
            </TableRow>
            {rows.map(({ registration, status }) => (
              <RegistrationRow
                key={`${term.id}-${registration.id}`}
                link={{ organizationId, eventId, registrationId: registration.id }}
                registration={registration}
                status={status}
                onRecordPayment={(trigger) => {
                  setPayment({ registrationId: registration.id, trigger })
                  setIsPaying(true)
                }}
              />
            ))}
          </TableBody>
        ))}
      </Table>
      {payment ? (
        <RecordPaymentDialog
          key={payment.registrationId}
          organizationId={organizationId}
          eventId={eventId}
          registrationId={payment.registrationId}
          isOpen={isPaying}
          onOpenChange={setIsPaying}
          returnFocusTo={payment.trigger}
        />
      ) : null}
    </div>
  )
}

// "31 přihlášek · volno 12 míst": the free places only for the unfiltered
// list, where every confirmed registration of the term is a row.
function groupSummary(term: ListTerm, rows: Row[], isFiltered: boolean) {
  const count = `${rows.length} ${czech(rows.length, "přihláška", "přihlášky", "přihlášek")}`
  if (isFiltered || term.capacity === undefined) return count
  const free = term.capacity - rows.filter((row) => row.status === "confirmed").length
  return free > 0
    ? `${count} · volno ${free} ${czech(free, "místo", "místa", "míst")}`
    : `${count} · plno`
}

const czech = (count: number, one: string, few: string, many: string) =>
  count === 1 ? one : count >= 2 && count <= 4 ? few : many

type RegistrationRowProps = {
  link: { organizationId: string; eventId: string; registrationId: string }
  registration: RegistrationSummary
  status: TermParticipation
  /** Gets the row's menu button, where the focus returns when the dialog closes. */
  onRecordPayment: (trigger: HTMLElement | null) => void
}

function RegistrationRow({ link, registration, status, onRecordPayment }: RegistrationRowProps) {
  const name = `${registration.firstName} ${registration.lastName}`
  const menuRef = useRef<HTMLButtonElement>(null)
  const hasObligation = registration.paymentState !== "none"

  return (
    <TableRow>
      <RegistrationNameCell
        link={link}
        firstName={registration.firstName}
        lastName={registration.lastName}
        canWrap
      >
        <p className="text-xs text-muted-foreground">
          přijato {formatPragueDateTime(registration.receivedAt)}
        </p>
      </RegistrationNameCell>
      <RegistrationCell link={link}>
        <ParticipationBadge status={status} />
      </RegistrationCell>
      <RegistrationCell link={link}>
        <span className="-ml-2 inline-flex">
          <PaymentStateBadge state={registration.paymentState} />
        </span>
      </RegistrationCell>
      <RegistrationCell
        link={link}
        isNumeric
      >
        {hasObligation ? (
          <>
            <span className="block font-mono text-base font-semibold">
              {formatCzk(Math.max(registration.balanceMinor, 0))}
            </span>
            <span className="block text-xs text-muted-foreground">
              z {formatCzk(registration.amountDueMinor)}
            </span>
          </>
        ) : (
          "—"
        )}
      </RegistrationCell>
      <TableCell className="text-right">
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuRef}
              variant="ghost"
              size="icon"
              aria-label={`Akce přihlášky ${name}`}
            >
              <IconDots aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link
                to={ROUTES.registration}
                params={link}
              >
                Otevřít detail
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onRecordPayment(menuRef.current)}>
              Zaznamenat platbu
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={`mailto:${registration.email}`}>Napsat e-mail</a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}
