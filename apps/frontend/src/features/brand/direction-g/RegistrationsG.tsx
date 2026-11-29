// Brand → Směr G → Seznam přihlášek (S5-T03-1, POC). Design only: every value comes from the shared data.
// The layout of E built from the UI of B: navigation in a dark green top bar instead of a sidebar,
// so the table gets the width; filters as a card of checkboxes with counts; the table grouped by
// term. From B: pill navigation with Tabler icons, segmented page tabs, initials, the remaining
// amount as the deciding figure, rounded cards with soft shadows.
import { Fragment } from "react"
import {
  IconBed,
  IconCalendarEvent,
  IconClipboardList,
  IconCreditCard,
  IconDots,
  IconLayoutDashboard,
  IconRefresh,
  IconSearch,
  IconSettings,
  IconX,
  type Icon,
} from "@tabler/icons-react"

import { BrandMark } from "@/components/BrandMark"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import {
  EVENT,
  EVENT_NAV,
  FACETS,
  LIST,
  PAYMENT_STATUS_LABELS,
  REGISTRATION_TABS,
  registrationHref,
  REGISTRATIONS,
  REMAINING,
  TERM_STATUS_LABELS,
  TERMS,
  type ListState,
  type NavKey,
  type PaymentStatus,
  type TermStatus,
} from "@/features/brand/data"

// One badge shape in G: a tinted pill without a border. Colour carries the meaning: green settled,
// orange needs attention, neutral for everything else. What is still owed stands out in the
// amount column, so an unpaid registration needs no louder badge.
const TERM_TONE = {
  confirmed: "success",
  waitlisted: "warning",
  pending: "secondary",
  cancelled: "secondary",
} as const satisfies Record<TermStatus, string>

const PAYMENT_TONE = {
  none: "secondary",
  unpaid: "secondary",
  partial: "warning",
  paid: "success",
} as const satisfies Record<PaymentStatus, string>

const NAV_ICONS: Record<NavKey, Icon> = {
  overview: IconLayoutDashboard,
  registrations: IconClipboardList,
  payments: IconCreditCard,
  rooms: IconBed,
  programme: IconCalendarEvent,
  settings: IconSettings,
}

const GROUP_COUNTS: Record<string, string> = {
  t1: "31 přihlášek · 24 potvrzeno · volno 12",
  t2: "14 přihlášek · plno · 9 náhradníků",
  t3: "7 přihlášek · volno 4",
}

const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")

function TopBar() {
  return (
    <header className="bg-sidebar text-sidebar-foreground">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 px-6 py-3">
        <BrandMark mark="monogram" />
        <p className="min-w-0 truncate text-sm">
          {EVENT.organization} · <span className="font-semibold">{EVENT.name}</span>
        </p>
      </div>
      <nav
        aria-label="Správa akce"
        className="px-6 pb-3"
      >
        <ul className="flex flex-wrap gap-1">
          {EVENT_NAV.map((item) => {
            const NavIcon = NAV_ICONS[item.key]
            return (
              <li key={item.key}>
                <a
                  href={item.href}
                  aria-current={item.isActive ? "page" : undefined}
                  className={
                    item.isActive
                      ? "flex items-center gap-2 rounded-full bg-sidebar-primary px-3 py-1.5 text-sm font-semibold text-sidebar-primary-foreground"
                      : "flex items-center gap-2 rounded-full px-3 py-1.5 text-sm hover:bg-sidebar-accent"
                  }
                >
                  <NavIcon
                    aria-hidden
                    className="size-5 shrink-0"
                    stroke={1.75}
                  />
                  {item.label}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </header>
  )
}

function FacetGroup({
  id,
  legend,
  options,
  checked,
}: {
  id: string
  legend: string
  options: { label: string; count: number }[]
  checked?: string
}) {
  return (
    <FieldSet>
      <FieldLegend variant="label">{legend}</FieldLegend>
      <div className="space-y-2">
        {options.map((option) => (
          <Field
            key={option.label}
            orientation="horizontal"
          >
            <Checkbox
              id={`${id}-${option.label}`}
              defaultChecked={option.label === checked}
            />
            <FieldLabel
              htmlFor={`${id}-${option.label}`}
              className="flex-1"
            >
              <span className="flex flex-1 items-baseline justify-between gap-2 font-normal">
                {option.label}
                <span className="text-xs text-muted-foreground tabular-nums">{option.count}</span>
              </span>
            </FieldLabel>
          </Field>
        ))}
      </div>
    </FieldSet>
  )
}

function Facets({ isFiltered }: { isFiltered: boolean }) {
  return (
    <Card className="w-60 shrink-0">
      <CardContent>
        <aside
          aria-label="Filtry"
          className="space-y-6"
        >
          <InputGroup>
            <InputGroupAddon>
              <IconSearch aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              aria-label="Hledat jméno nebo e-mail"
              placeholder="Jméno nebo e-mail"
              defaultValue={isFiltered ? "Nováček" : undefined}
            />
          </InputGroup>
          <FacetGroup
            id="g-participation"
            legend="Stav účasti"
            options={FACETS.participation}
          />
          <FacetGroup
            id="g-payment"
            legend="Platba"
            options={FACETS.payment}
            checked={isFiltered ? "Nezaplaceno" : undefined}
          />
          <FacetGroup
            id="g-terms"
            legend="Termín"
            options={FACETS.terms}
          />
        </aside>
      </CardContent>
    </Card>
  )
}

function GroupedRows() {
  return TERMS.map((term) => {
    const rows = REGISTRATIONS.flatMap((registration) =>
      registration.terms
        .filter((entry) => entry.label === term.label)
        .map((entry) => ({ registration, status: entry.status })),
    )
    return (
      <Fragment key={term.id}>
        <TableRow data-decor="group">
          <TableCell colSpan={5}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span
                data-decor="heading"
                className="text-lg whitespace-normal"
              >
                {term.label}
              </span>
              <span className="text-xs text-muted-foreground">{GROUP_COUNTS[term.id]}</span>
            </div>
          </TableCell>
        </TableRow>
        {rows.map(({ registration, status }) => (
          <TableRow key={`${term.id}-${registration.id}`}>
            <TableCell className="align-top">
              <div className="flex max-w-72 items-start gap-3">
                <Avatar>
                  <AvatarFallback>{initials(registration.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <a
                    href={registrationHref(registration.id)}
                    className="block font-semibold break-words whitespace-normal hover:underline"
                  >
                    {registration.name}
                  </a>
                  <span className="block text-xs text-muted-foreground">
                    {registration.received}
                  </span>
                </div>
              </div>
            </TableCell>
            <TableCell className="align-top">
              <Badge variant={TERM_TONE[status]}>{TERM_STATUS_LABELS[status]}</Badge>
            </TableCell>
            <TableCell className="align-top">
              <Badge variant={PAYMENT_TONE[registration.payment]}>
                {PAYMENT_STATUS_LABELS[registration.payment]}
              </Badge>
            </TableCell>
            <TableCell className="text-right align-top">
              <span className="block text-base font-semibold tabular-nums">
                {REMAINING[registration.id]}
              </span>
              {registration.payment === "none" ? null : (
                <span className="block text-xs text-muted-foreground tabular-nums">
                  z {registration.total}
                </span>
              )}
            </TableCell>
            <TableCell className="text-right align-top">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Akce přihlášky ${registration.name}`}
                  >
                    <IconDots aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem>Otevřít detail</DropdownMenuItem>
                  <DropdownMenuItem>Zaznamenat platbu</DropdownMenuItem>
                  <DropdownMenuItem>Napsat e-mail</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </Fragment>
    )
  })
}

function NoRows({ isFiltered }: { isFiltered: boolean }) {
  return (
    <div className="rounded-3xl border-2 border-dashed">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            {isFiltered ? <IconSearch aria-hidden /> : <IconClipboardList aria-hidden />}
          </EmptyMedia>
          <EmptyTitle>
            {isFiltered
              ? "Žádná přihláška neodpovídá filtrům"
              : "Tato akce zatím nemá žádné přihlášky"}
          </EmptyTitle>
        </EmptyHeader>
        {isFiltered ? (
          <EmptyContent>
            <Button variant="outline">
              <IconX aria-hidden />
              Zrušit filtry
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    </div>
  )
}

export function RegistrationsG({ state = "ready" }: { state?: ListState }) {
  const hasTable = state === "ready" || state === "loading"
  return (
    <div className="min-h-svh bg-background text-foreground">
      <TopBar />
      <main className="space-y-6 px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-4xl">Přihlášky</h1>
          <div className="flex items-center gap-4">
            <nav aria-label="Přihlášky">
              <ul className="flex gap-1 rounded-full bg-muted p-1">
                {REGISTRATION_TABS.map((tab) => (
                  <li key={tab.label}>
                    <a
                      href={tab.href}
                      aria-current={tab.isActive ? "page" : undefined}
                      className={
                        tab.isActive
                          ? "block rounded-full bg-card px-3 py-1.5 text-sm font-semibold shadow-sm"
                          : "block rounded-full px-3 py-1.5 text-sm hover:bg-accent"
                      }
                    >
                      {tab.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <Button
              variant="outline"
              size="icon"
              aria-label="Aktualizovat"
            >
              <IconRefresh aria-hidden />
            </Button>
          </div>
        </div>

        <div className="flex items-start gap-6">
          <Facets isFiltered={state === "no-results"} />
          <div className="min-w-0 flex-1 space-y-3">
            {hasTable ? (
              <Card padding="none">
                <Table containerLabel="Tabulka přihlášek">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Účastník</TableHead>
                      <TableHead>Účast</TableHead>
                      <TableHead>Platba</TableHead>
                      <TableHead className="text-right">Zbývá zaplatit</TableHead>
                      <TableHead>
                        <span className="sr-only">Akce</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>{state === "ready" ? <GroupedRows /> : null}</TableBody>
                </Table>
                {state === "loading" ? (
                  <LoadingBlock
                    label="Načítání přihlášek"
                    className="space-y-4 p-5"
                  >
                    <Skeleton className="h-6 w-48" />
                    {[1, 2].map((row) => (
                      <div
                        key={row}
                        className="flex items-center gap-3"
                      >
                        <Skeleton className="size-8" />
                        <Skeleton className="h-8 flex-1" />
                      </div>
                    ))}
                    <Skeleton className="h-6 w-48" />
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-8" />
                      <Skeleton className="h-8 flex-1" />
                    </div>
                  </LoadingBlock>
                ) : null}
              </Card>
            ) : null}
            {state === "no-results" ? <NoRows isFiltered /> : null}
            {state === "empty" ? <NoRows isFiltered={false} /> : null}
            {state === "ready" ? (
              <p className="text-sm text-muted-foreground">
                {LIST.shown} z {LIST.total} přihlášek · {LIST.updated}
              </p>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  )
}
