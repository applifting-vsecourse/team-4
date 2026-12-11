import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const SAMPLE_REGISTRATIONS = [
  { name: "Jana Ukázková", status: "confirmed", payment: "4 500 Kč" },
  { name: "Petr Vzorový", status: "proposed", payment: null },
  { name: "Eva Příkladná", status: "waitlisted", payment: null },
] as const

const STATUS_BADGE = {
  confirmed: <Badge variant="success">Potvrzeno</Badge>,
  proposed: <Badge variant="outline">Návrh: přijmout</Badge>,
  waitlisted: <Badge variant="warning">Náhradník</Badge>,
}

/** A static sample of the organizer's event overview, with made-up data. */
export function OrganizerDemo() {
  return (
    <Card>
      <CardHeader>
        <CardDescription>1. termín · 12.–19. 7. 2027</CardDescription>
        <CardTitle>Letní tábor Modrá Hora</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold tabular-nums">42 / 48</span>
              <span className="text-sm text-muted-foreground">obsazeno</span>
            </div>
            <Progress
              value={88}
              aria-label="Obsazenost 42 ze 48 míst"
            />
          </div>
          <Table containerLabel="Ukázka přihlášek účastníků">
            <TableHeader>
              <TableRow>
                <TableHead>Účastník</TableHead>
                <TableHead>Stav</TableHead>
                <TableHead>Přijatá platba</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {SAMPLE_REGISTRATIONS.map(({ name, status, payment }) => (
                <TableRow key={name}>
                  <TableCell>{name}</TableCell>
                  <TableCell>{STATUS_BADGE[status]}</TableCell>
                  <TableCell>
                    {payment ? (
                      <span className="flex items-center gap-2">
                        {payment}
                        <Badge variant="secondary">Simulace</Badge>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Zatím nic</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
