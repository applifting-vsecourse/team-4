import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ChevronRight, CircleCheck } from "lucide-react"

import { ROUTES } from "@/app/routes"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Money } from "@/components/Money"
import { PageSection } from "@/components/PageSection"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

import { eventOverviewQueryOptions } from "@/features/registrations/api/eventRegistrationQueryOptions"
import type {
  EventOverview as Overview,
  TermOverview,
} from "@/features/registrations/api/eventRegistrationSchemas"

type EventParams = { organizationId: string; eventId: string }

// Správa akce → Přehled (F36): what needs handling, then registrations,
// accommodation and payments in numbers. It only orients and links to the
// screens where things are done. While loading or after a failure it never
// shows zeros or "Vše vyřízeno".
export function EventOverview(params: EventParams) {
  const query = useQuery(eventOverviewQueryOptions(params.organizationId, params.eventId))

  if (query.isError && !query.data) {
    return (
      <LoadError
        title="Přehled se nepodařilo načíst"
        isRetrying={query.isFetching}
        onRetry={() => query.refetch()}
      />
    )
  }
  if (!query.data) {
    return (
      <LoadingBlock
        label="Načítání přehledu"
        className="space-y-8"
      >
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
      </LoadingBlock>
    )
  }

  const overview = query.data
  return (
    <div className="space-y-8">
      {query.isError ? (
        <LoadError
          title="Přehled se nepodařilo aktualizovat"
          shownFrom={query.dataUpdatedAt}
          isRetrying={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : null}
      <ToDo
        params={params}
        overview={overview}
      />
      <Registrations
        params={params}
        overview={overview}
      />
      <Accommodation
        params={params}
        terms={overview.terms}
      />
      <Payments
        params={params}
        payments={overview.payments}
      />
    </div>
  )
}

type ToDoItem =
  | { kind: "requests"; count: number }
  | { kind: "pending" | "unplaced"; count: number; term: TermOverview }

function ToDo({ params, overview }: { params: EventParams; overview: Overview }) {
  const items: ToDoItem[] = [
    ...(overview.pendingRequestCount > 0
      ? [{ kind: "requests" as const, count: overview.pendingRequestCount }]
      : []),
    ...overview.terms
      .filter((term) => term.pending > 0)
      .map((term) => ({ kind: "pending" as const, count: term.pending, term })),
    ...overview.terms
      .filter((term) => term.unplaced > 0)
      .map((term) => ({ kind: "unplaced" as const, count: term.unplaced, term })),
  ]

  return (
    <PageSection title="K vyřízení">
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-sm">
          <CircleCheck
            aria-hidden="true"
            className="size-4 shrink-0 text-success"
          />
          <span className="font-medium">Vše vyřízeno</span>
          <span className="text-muted-foreground">Žádné žádosti nečekají na rozhodnutí.</span>
        </p>
      ) : (
        <Card padding="none">
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <li key={item.kind === "requests" ? item.kind : `${item.kind}-${item.term.termId}`}>
                <ToDoLink
                  params={params}
                  item={item}
                />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </PageSection>
  )
}

const TODO_LINK =
  "flex items-center gap-3 px-6 py-3 text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"

// Each line opens the screen where it is handled; clicking changes nothing.
function ToDoLink({ params, item }: { params: EventParams; item: ToDoItem }) {
  const content = (label: string) => (
    <>
      <span className="min-w-0 flex-1">{label}</span>
      <Badge variant="warning">{item.count}</Badge>
      <ChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground"
      />
    </>
  )
  if (item.kind === "requests") {
    return (
      <Link
        to={ROUTES.eventRegistrations}
        params={params}
        search={{ view: "approvals" }}
        className={TODO_LINK}
      >
        {content("Žádosti o změnu")}
      </Link>
    )
  }
  if (item.kind === "pending") {
    return (
      <Link
        to={ROUTES.eventRegistrations}
        params={params}
        search={{ view: "evaluation", evaluationTerm: item.term.termId }}
        className={TODO_LINK}
      >
        {content(`Čeká na vyhodnocení · ${item.term.label}`)}
      </Link>
    )
  }
  return (
    <Link
      to={ROUTES.eventRooms}
      params={params}
      search={{ tab: "split", term: item.term.termId }}
      className={TODO_LINK}
    >
      {content(`Bez pokoje · ${item.term.label}`)}
    </Link>
  )
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-mono text-h3 tabular-nums">{children}</dd>
    </div>
  )
}

function Registrations({ params, overview }: { params: EventParams; overview: Overview }) {
  return (
    <PageSection
      title="Přihlášky"
      actions={
        <Button
          asChild
          variant="secondary"
          size="sm"
        >
          <Link
            to={ROUTES.eventRegistrations}
            params={params}
          >
            Zobrazit přihlášky
          </Link>
        </Button>
      }
    >
      <Card>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-4">
            <Stat label="Přihlášené osoby">{overview.peopleCount}</Stat>
            <Stat label="Potvrzené účasti">{overview.confirmedTotal}</Stat>
            <Stat label="Čekající účasti">{overview.pendingTotal}</Stat>
            <Stat label="Náhradnické účasti">{overview.waitlistedTotal}</Stat>
          </dl>
        </CardContent>
      </Card>
      <Card padding="none">
        <Table containerLabel="Účasti po termínech">
          <TableHeader>
            <TableRow>
              <TableHead>Termín</TableHead>
              <TableHead className="text-right">Potvrzení</TableHead>
              <TableHead className="text-right">Čekají na vyhodnocení</TableHead>
              <TableHead className="text-right">Náhradníci</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overview.terms.map((term) => {
              const cell = (children: ReactNode, isNumeric = true) => (
                <TermCell
                  isNumeric={isNumeric}
                  link={
                    <Link
                      to={ROUTES.eventRegistrations}
                      params={params}
                      search={{ termId: term.termId }}
                      aria-hidden="true"
                      tabIndex={-1}
                      className="absolute inset-0"
                    />
                  }
                >
                  {children}
                </TermCell>
              )
              return (
                <TableRow key={term.termId}>
                  <TableCell className="relative">
                    <Link
                      to={ROUTES.eventRegistrations}
                      params={params}
                      search={{ termId: term.termId }}
                      aria-label={`Přihlášky termínu ${term.label}`}
                      className={TERM_LINK}
                    >
                      {term.label}
                    </Link>
                  </TableCell>
                  {cell(term.confirmed)}
                  {cell(term.pending)}
                  {cell(term.waitlisted)}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>
    </PageSection>
  )
}

function Accommodation({ params, terms }: { params: EventParams; terms: TermOverview[] }) {
  return (
    <PageSection
      title="Ubytování"
      actions={
        <Button
          asChild
          variant="secondary"
          size="sm"
        >
          <Link
            to={ROUTES.eventRooms}
            params={params}
          >
            Zobrazit ubytování
          </Link>
        </Button>
      }
    >
      <Card padding="none">
        <Table containerLabel="Ubytování po termínech">
          <TableHeader>
            <TableRow>
              <TableHead>Termín</TableHead>
              <TableHead className="text-right">Lůžka</TableHead>
              <TableHead className="text-right">Přistýlky</TableHead>
              <TableHead className="text-right">Potvrzení</TableHead>
              <TableHead className="text-right">S pokojem</TableHead>
              <TableHead className="text-right">Bez pokoje</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {terms.map((term) => {
              const cell = (children: ReactNode) => (
                <TermCell
                  isNumeric
                  link={
                    <Link
                      to={ROUTES.eventRooms}
                      params={params}
                      search={{ tab: "occupancy", term: term.termId }}
                      aria-hidden="true"
                      tabIndex={-1}
                      className="absolute inset-0"
                    />
                  }
                >
                  {children}
                </TermCell>
              )
              return (
                <TableRow key={term.termId}>
                  <TableCell className="relative">
                    <Link
                      to={ROUTES.eventRooms}
                      params={params}
                      search={{ tab: "occupancy", term: term.termId }}
                      aria-label={`Obsazenost termínu ${term.label}`}
                      className={TERM_LINK}
                    >
                      {term.label}
                    </Link>
                  </TableCell>
                  {cell(term.baseBeds)}
                  {cell(term.extraBeds)}
                  {cell(term.confirmed)}
                  {cell(term.placed)}
                  {cell(
                    <span className={cn(term.unplaced > 0 && "font-medium text-warning")}>
                      {term.unplaced}
                    </span>,
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>
    </PageSection>
  )
}

function Payments({ params, payments }: { params: EventParams; payments: Overview["payments"] }) {
  return (
    <PageSection
      title="Platby"
      actions={
        <>
          <Button
            asChild
            variant="secondary"
            size="sm"
          >
            <Link
              to={ROUTES.eventRegistrations}
              params={params}
              search={{ payment: "unpaid" }}
            >
              Zobrazit nezaplacené
            </Link>
          </Button>
          <Button
            asChild
            variant="secondary"
            size="sm"
          >
            <Link
              to={ROUTES.eventPayments}
              params={params}
            >
              Zobrazit platby a salda
            </Link>
          </Button>
        </>
      }
    >
      <Card>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-5">
            <Stat label="Přijato">
              <Money minor={payments.receivedMinor} />
            </Stat>
            <Stat label="Zbývá zaplatit">
              <span className={cn(payments.debtMinor > 0 && "text-destructive")}>
                <Money
                  minor={payments.debtMinor}
                  isEmphasised
                />
              </span>
            </Stat>
            <Stat label="Zaplaceno">{payments.paidCount}</Stat>
            <Stat label="Částečně zaplaceno">{payments.partialCount}</Stat>
            <Stat label="Nezaplaceno">{payments.unpaidCount}</Stat>
          </dl>
        </CardContent>
      </Card>
    </PageSection>
  )
}

const TERM_LINK =
  "block font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"

// The whole row is one link, named by the term (as in the registration list);
// the other cells carry a hidden overlay because Safari can't position on <tr>.
function TermCell({
  link,
  isNumeric,
  children,
}: {
  link: ReactNode
  isNumeric: boolean
  children: ReactNode
}) {
  return (
    <TableCell className={cn("relative whitespace-nowrap", isNumeric && "text-right")}>
      {isNumeric ? <span className="font-mono tabular-nums">{children}</span> : children}
      {link}
    </TableCell>
  )
}
