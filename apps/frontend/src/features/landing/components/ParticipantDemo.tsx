import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

const SAMPLE_PROGRAMME = [
  { time: "Po 12. 7. 14:00", title: "Příjezd a ubytování" },
  { time: "Po 12. 7. 18:00", title: "Večeře a seznámení" },
  { time: "Út 13. 7. 9:00", title: "Výlet na Modrou Horu" },
]

/** A static sample of a participant's own registration, with made-up data. */
export function ParticipantDemo() {
  return (
    <Card>
      <CardHeader>
        <CardDescription>Moje přihláška · 1. termín · 12.–19. 7. 2027</CardDescription>
        <CardTitle>Letní tábor Modrá Hora</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Jana Ukázková</span>
            <Badge variant="success">Účast potvrzena</Badge>
          </div>
          <Separator />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Zaplaceno 4 500 Kč z 4 500 Kč</span>
            {/* The label and variant of a paid registration in the app. */}
            <Badge variant="success">Zaplaceno</Badge>
          </div>
          <Separator />
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">Program</h3>
            <ul className="flex flex-col gap-1">
              {SAMPLE_PROGRAMME.map(({ time, title }) => (
                <li
                  key={time}
                  className="flex gap-4"
                >
                  <span className="w-32 shrink-0 font-mono text-sm text-muted-foreground tabular-nums">
                    {time}
                  </span>
                  <span>{title}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
