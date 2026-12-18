import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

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
