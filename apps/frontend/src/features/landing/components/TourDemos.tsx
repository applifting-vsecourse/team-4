import { PaymentStateBadge } from "@/components/PaymentStateBadge"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

// Product demos of the landing page tour (S5-T03): the real kit with sample data, so a visitor sees
// what the app looks like. They repeat the step's text in pictures, so they are decorative
// (`aria-hidden` by the tour) and hold nothing focusable.

const TERMS = [
  { label: "Turnus 1", dates: "5.–18. 7.", taken: 24, capacity: 36 },
  { label: "Turnus 2", dates: "2.–15. 8.", taken: 36, capacity: 36 },
  { label: "Víkend pro vedoucí", dates: "13.–15. 8.", taken: 3, capacity: 12 },
]

/** Step 1: an event with its terms and their capacity. */
export function EventDemo() {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Letní tábor 2027</CardTitle>
          <Badge variant="success">Otevřeno</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <ul className="space-y-4">
          {TERMS.map((term) => (
            <li
              key={term.label}
              className="space-y-2"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-semibold">{term.label}</span>
                <span className="text-muted-foreground">{term.dates}</span>
                <span className="ml-auto font-mono">
                  {term.taken} / {term.capacity}
                </span>
              </div>
              <Progress value={(term.taken / term.capacity) * 100} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

const REGISTRATIONS = [
  { name: "Tereza N.", term: "Turnus 1", status: "Potvrzeno", variant: "success" },
  { name: "Jakub D.", term: "Turnus 2", status: "Náhradník", variant: "warning" },
  { name: "Eliška S.", term: "Turnus 1", status: "Potvrzeno", variant: "success" },
  {
    name: "Tomáš Č.",
    term: "Víkend pro vedoucí",
    status: "Čeká na rozhodnutí",
    variant: "secondary",
  },
] as const

/** Step 2: registrations arriving, each with its state. */
export function RegistrationsDemo() {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Nové přihlášky</CardTitle>
          <Badge variant="secondary">dnes 4</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {REGISTRATIONS.map((registration) => (
            <li
              key={registration.name}
              className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="font-semibold">{registration.name}</p>
                <p className="text-sm text-muted-foreground">{registration.term}</p>
              </div>
              <Badge variant={registration.variant}>{registration.status}</Badge>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

const ROOMS = [
  { name: "Chatka 1", beds: 4, taken: 4 },
  { name: "Chatka 2", beds: 4, taken: 3 },
  { name: "Pokoj u kuchyně", beds: 2, taken: 1 },
]

const PAYMENTS = [
  { state: "paid", count: 19 },
  { state: "partial", count: 20 },
] as const

/** Step 3: rooms filled bed by bed, and the money still to come. */
export function RoomsPaymentsDemo() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Pokoje</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {ROOMS.map((room) => (
              <li
                key={room.name}
                className="space-y-1.5"
              >
                <p className="text-sm font-semibold">{room.name}</p>
                <div className="flex gap-1.5">
                  {Array.from({ length: room.beds }, (_, bed) => (
                    <span
                      key={bed}
                      className={
                        bed < room.taken
                          ? "h-3 flex-1 rounded-full bg-primary"
                          : "h-3 flex-1 rounded-full bg-muted"
                      }
                    />
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Platby</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <p className="text-sm text-muted-foreground">Zbývá zaplatit</p>
            <p className="font-mono text-h2">48 500 Kč</p>
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {PAYMENTS.map((payment) => (
              <li
                key={payment.state}
                className="flex items-center gap-1.5"
              >
                <PaymentStateBadge state={payment.state} />
                <span className="font-mono text-sm tabular-nums">{payment.count}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
