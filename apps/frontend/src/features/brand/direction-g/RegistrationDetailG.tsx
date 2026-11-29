// Brand → Směr G → Detail přihlášky (S5-T03-1, POC). Design only: every value comes from the shared data.
// The organizer opens a registration from the list. The organization and the event are already in
// the top bar switchers, so the breadcrumb starts inside the event: Přihlášky / participant.
import { IconDots, IconMail } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import {
  EVENT_NAV,
  PAYMENT_STATUS_LABELS,
  REGISTRATIONS,
  REMAINING,
  TERM_STATUS_LABELS,
  TERMS,
} from "@/features/brand/data"
import { OrganizerTopBarG } from "@/features/brand/direction-g/OrganizerTopBarG"
import { PAYMENT_TONE, TERM_TONE } from "@/features/brand/direction-g/tones"

function findRegistration(id: string) {
  const registration = REGISTRATIONS.find((candidate) => candidate.id === id)
  if (!registration) throw new Error(`Registration ${id} is missing from the brand data.`)
  return registration
}

// Two terms in two states and a partial payment: the detail with the most to show.
const REGISTRATION = findRegistration("r2")
const REGISTRATIONS_HREF = EVENT_NAV.find((item) => item.key === "registrations")?.href

const ANSWERS = [
  ["Datum narození", "21. 6. 2013"],
  ["Pohlaví pro ubytování", "Muž"],
  ["Škola", "ZŠ Dubová"],
  ["Oddíl", "Vlci"],
  ["Doprava", "Společný autobus z Prahy"],
  ["Strava", "Bez omezení"],
  ["Zdravotní omezení", "Alergie na pyl, s sebou antihistaminika"],
]

const termDates = (label: string) => TERMS.find((term) => term.label === label)?.dates

export function RegistrationDetailG() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <OrganizerTopBarG />
      <main className="space-y-6 px-6 py-8">
        <div className="space-y-3">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href={REGISTRATIONS_HREF}>Přihlášky</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{REGISTRATION.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl">{REGISTRATION.name}</h1>
              <p className="text-sm text-muted-foreground">
                Přihláška přijata {REGISTRATION.received}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline">
                <IconMail aria-hidden />
                Napsat e-mail
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Další akce přihlášky"
                  >
                    <IconDots aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem>Upravit údaje</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive">Odhlásit z akce</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Termíny</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {REGISTRATION.terms.map((term) => (
                    <li
                      key={term.label}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold break-words">{term.label}</p>
                        <p className="text-sm text-muted-foreground">{termDates(term.label)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={TERM_TONE[term.status]}>
                          {TERM_STATUS_LABELS[term.status]}
                        </Badge>
                        {term.status === "waitlisted" ? (
                          <Button
                            variant="outline"
                            size="sm"
                          >
                            Potvrdit místo
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Údaje z přihlášky</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                  {ANSWERS.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="font-medium break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Platba</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <p>
                      <span className="block text-sm text-muted-foreground">Zbývá zaplatit</span>
                      <span className="block text-3xl font-semibold tabular-nums">
                        {REMAINING[REGISTRATION.id]}
                      </span>
                    </p>
                    <Badge variant={PAYMENT_TONE[REGISTRATION.payment]}>
                      {PAYMENT_STATUS_LABELS[REGISTRATION.payment]}
                    </Badge>
                  </div>
                  <dl className="divide-y text-sm">
                    <div className="flex justify-between gap-3 py-2">
                      <dt className="text-muted-foreground">Celkem</dt>
                      <dd className="tabular-nums">{REGISTRATION.total}</dd>
                    </div>
                    <div className="flex justify-between gap-3 py-2">
                      <dt className="text-muted-foreground">Zaplaceno</dt>
                      <dd className="tabular-nums">{REGISTRATION.paid}</dd>
                    </div>
                  </dl>
                  <Button className="w-full">Zaznamenat platbu</Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Kontakt</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-muted-foreground">E-mail</dt>
                    <dd className="font-medium break-all">{REGISTRATION.email}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Telefon</dt>
                    <dd className="font-medium tabular-nums">{REGISTRATION.phone}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
