import { useLayoutEffect, useMemo, useRef, useState } from "react"
import { IconClipboardList, IconDots, IconX, IconZoomCancel } from "@tabler/icons-react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { ParticipationBadge } from "@/components/ParticipationBadge"
import { PaymentStateBadge } from "@/components/PaymentStateBadge"
import { RefreshButton } from "@/components/RefreshButton"
import { RegistrationCell, RegistrationNameCell } from "@/components/RegistrationRowLink"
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
import { formatCalendarRange, formatPragueDateTime } from "@/lib/date"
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

type ListTerm = {
  id: string
  label: string
  startDate: string
  endDate: string
  capacity?: number
}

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
  const view = useMemo(
    () => (data ? getRegistrationView(data.registrations, terms, filter) : undefined),
    [data, terms, filter],
  )

  return (
    <section
      aria-label="Seznam přihlášek"
      aria-busy={query.isFetching}
      className="@container/registrations space-y-4"
    >
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-4">
        <p
          className="text-sm text-muted-foreground"
          aria-live="polite"
        >
          {data && view ? registrationCountLabel(view, data.total) : null}
        </p>
        <RefreshButton
          isRefreshing={query.isFetching}
          onRefresh={() => query.refetch()}
        />
      </div>
      {/* The panel, rather than the viewport, must have room for both filters and the table. */}
      <div className="flex flex-col items-start gap-6 @5xl/registrations:flex-row">
        <div className="registrations-filter-sticky w-full @5xl/registrations:w-60 @5xl/registrations:shrink-0">
          <div className="registrations-filter-scroll">
            <RegistrationFilters
              terms={terms}
              filter={filter}
              onChange={onFilterChange}
            />
          </div>
        </div>
        <div className="w-full min-w-0 flex-1 space-y-4">
          {query.isError ? (
            <LoadError
              shownFrom={data ? query.dataUpdatedAt : undefined}
              isRetrying={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : null}
          {data && view ? (
            <RegistrationsResult
              organizationId={organizationId}
              eventId={eventId}
              total={data.total}
              view={view}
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
    </section>
  )
}

type RegistrationsResultProps = {
  organizationId: string
  eventId: string
  total: number
  view: RegistrationView
  onClearFilters: () => void
}

type Row = { registration: RegistrationSummary; status: TermParticipation }
type RegistrationGroup = { term: ListTerm; rows: Row[] }
type RegistrationView = {
  shown: RegistrationSummary[]
  groups: RegistrationGroup[]
  isFiltered: boolean
  occurrenceCount: number
}

function getRegistrationView(
  registrations: RegistrationSummary[],
  terms: ListTerm[],
  filter: RegistrationFilter,
): RegistrationView {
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

  return {
    shown,
    groups,
    isFiltered,
    occurrenceCount: groups.reduce((count, group) => count + group.rows.length, 0),
  }
}

function registrationCountLabel(view: RegistrationView, total: number) {
  const responseSuffix =
    view.shown.length === 0 || view.shown.length > 4
      ? " odpovídajících filtrům"
      : " odpovídající filtrům"
  const shownCount = `${view.shown.length} ${czech(
    view.shown.length,
    "unikátní přihláška",
    "unikátní přihlášky",
    "unikátních přihlášek",
  )}${view.isFiltered ? responseSuffix : ""}`
  const occurrences = `${view.occurrenceCount} ${czech(
    view.occurrenceCount,
    "výskyt v termínu",
    "výskyty v termínech",
    "výskytů v termínech",
  )}`
  const totalCount = `${total} ${czech(total, "přihláška", "přihlášky", "přihlášek")}`

  return `Zobrazeno ${shownCount} · ${occurrences} · celkem ${totalCount} v akci`
}

function RegistrationsResult({
  organizationId,
  eventId,
  total,
  view,
  onClearFilters,
}: RegistrationsResultProps) {
  // The last payment stays mounted after closing, so the dialog can animate out
  // and hand the focus back to the row's menu it came from.
  const [payment, setPayment] = useState<{ registrationId: string; trigger: HTMLElement | null }>()
  const [isPaying, setIsPaying] = useState(false)
  const tableRef = useRef<HTMLTableElement>(null)
  const stickyLayersRef = useRef<HTMLDivElement>(null)
  const [stickyTerms, setStickyTerms] = useState<{ current?: string; next?: string }>({})
  const [isStickyVisible, setIsStickyVisible] = useState(false)
  const { groups, isFiltered } = view

  // The table's horizontal overflow wrapper is not the page's vertical scroller.
  // Mirror its column and active-term headings in a fixed, aria-hidden layer so
  // they stay with the document scroll without adding a second vertical scroller.
  useLayoutEffect(() => {
    const table = tableRef.current
    const container = table?.parentElement
    const layers = stickyLayersRef.current
    const header = table?.tHead
    if (!table || !container || !layers || !header) return

    const organizerBar = document.querySelector<HTMLElement>('[data-slot="organizer-bar"]')
    let frame: number | undefined
    let isVisibleState = false
    let termState = ""

    const measure = () => {
      const barBottom = organizerBar?.getBoundingClientRect().bottom ?? 0
      const containerRect = container.getBoundingClientRect()
      const headerHeight = header.getBoundingClientRect().height
      const termRows = Array.from(
        table.querySelectorAll<HTMLTableRowElement>("[data-registration-term-row]"),
      )
      const termTop = barBottom + headerHeight
      let currentIndex = -1
      termRows.forEach((row, index) => {
        if (row.getBoundingClientRect().top <= termTop + 0.5) currentIndex = index
      })
      const nextIndex = currentIndex < 0 ? -1 : currentIndex + 1
      const currentTerm = groups[currentIndex]?.term
      const nextTerm = groups[nextIndex]?.term
      const nextTermTop = termRows[nextIndex]?.getBoundingClientRect().top
      const currentHeight = termRows[currentIndex]?.getBoundingClientRect().height ?? 0
      const isVisible =
        containerRect.top < barBottom &&
        containerRect.bottom > barBottom + headerHeight + currentHeight
      if (isVisible !== isVisibleState) {
        isVisibleState = isVisible
        setIsStickyVisible(isVisible)
      }
      const push =
        nextTermTop === undefined
          ? 0
          : Math.max(0, Math.min(currentHeight, currentHeight - (nextTermTop - termTop)))
      const termKey = `${currentTerm?.id ?? ""}:${nextTerm?.id ?? ""}`
      if (termKey !== termState) {
        termState = termKey
        setStickyTerms({ current: currentTerm?.id, next: nextTerm?.id })
      }

      const headerCells = Array.from(header.rows[0]?.cells ?? [])
      const columns = headerCells.map((cell) => `${cell.getBoundingClientRect().width}px`).join(" ")
      layers.style.setProperty(
        "--registrations-sticky-left",
        `${containerRect.left + container.clientLeft}px`,
      )
      layers.style.setProperty("--registrations-sticky-width", `${container.clientWidth}px`)
      layers.style.setProperty("--registrations-sticky-table-width", `${table.scrollWidth}px`)
      layers.style.setProperty("--registrations-sticky-scroll-left", `${container.scrollLeft}px`)
      layers.style.setProperty("--registrations-sticky-columns", columns)
      layers.style.setProperty("--registrations-sticky-header-height", `${headerHeight}px`)
      layers.style.setProperty("--registrations-sticky-term-height", `${currentHeight}px`)
      layers.style.setProperty("--registrations-sticky-current-top", `${headerHeight - push}px`)
      layers.style.setProperty(
        "--registrations-sticky-next-top",
        `${headerHeight + currentHeight - push}px`,
      )
    }

    const update = () => {
      if (typeof window.requestAnimationFrame !== "function") {
        measure()
        return
      }
      if (frame !== undefined) return
      frame = window.requestAnimationFrame(() => {
        frame = undefined
        measure()
      })
    }

    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    container.addEventListener("scroll", update, { passive: true })
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update)
    resizeObserver?.observe(container)
    resizeObserver?.observe(table)
    resizeObserver?.observe(header)
    if (organizerBar) resizeObserver?.observe(organizerBar)

    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      container.removeEventListener("scroll", update)
      resizeObserver?.disconnect()
      if (frame !== undefined && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(frame)
      }
    }
  }, [groups])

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

  const stickyCurrent = groups.find((group) => group.term.id === stickyTerms.current)
  const stickyNext = groups.find((group) => group.term.id === stickyTerms.next)

  return (
    <>
      <Table
        ref={tableRef}
        containerLabel="Tabulka přihlášek"
      >
        <TableHeader>
          <TableRow>
            <TableHead>Účastník</TableHead>
            <TableHead>Stav účasti</TableHead>
            <TableHead>Stav platby</TableHead>
            <TableHead className="text-right">Zbývá zaplatit</TableHead>
            <TableHead>
              <span className="sr-only">Akce</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        {groups.map(({ term, rows }) => (
          <TableBody
            key={term.id}
            aria-labelledby={`registration-term-${term.id}`}
          >
            <TableRow
              data-registration-term-row
              variant="termGroup"
            >
              <TableHead
                id={`registration-term-${term.id}`}
                colSpan={5}
                scope="rowgroup"
                variant="termBand"
              >
                <TermBandContent
                  term={term}
                  summary={groupSummary(term, rows, isFiltered)}
                />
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
      <div
        ref={stickyLayersRef}
        aria-hidden="true"
        data-visible={isStickyVisible}
        className="registrations-sticky-layers text-sm"
      >
        <div className="registrations-sticky-content">
          <div className="registrations-sticky-column-row">
            <div className="registrations-sticky-column">Účastník</div>
            <div className="registrations-sticky-column">Stav účasti</div>
            <div className="registrations-sticky-column">Stav platby</div>
            <div className="registrations-sticky-column text-right">Zbývá zaplatit</div>
            <div className="registrations-sticky-column" />
          </div>
          {stickyCurrent ? (
            <div className="registrations-sticky-term registrations-sticky-term-current">
              <TermBandContent
                term={stickyCurrent.term}
                summary={groupSummary(stickyCurrent.term, stickyCurrent.rows, isFiltered)}
              />
            </div>
          ) : null}
          {stickyNext ? (
            <div className="registrations-sticky-term registrations-sticky-term-next">
              <TermBandContent
                term={stickyNext.term}
                summary={groupSummary(stickyNext.term, stickyNext.rows, isFiltered)}
              />
            </div>
          ) : null}
        </div>
      </div>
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
    </>
  )
}

function TermBandContent({ term, summary }: { term: ListTerm; summary: string }) {
  return (
    <span className="flex w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <span className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-semibold text-foreground">{term.label}</span>
        <span className="text-xs font-normal text-muted-foreground">
          {formatCalendarRange(term.startDate, term.endDate)}
        </span>
      </span>
      <span className="text-xs font-normal text-muted-foreground">{summary}</span>
    </span>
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
