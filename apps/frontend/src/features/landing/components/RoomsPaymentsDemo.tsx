import { PaymentStateBadge } from "@/components/PaymentStateBadge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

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
