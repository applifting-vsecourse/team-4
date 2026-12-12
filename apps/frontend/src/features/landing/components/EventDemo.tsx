import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

// Product demos of the landing page tour: the real kit with sample data, so a visitor sees what the
// app looks like. They repeat the step's text in pictures, so they are decorative (`aria-hidden` by
// the tour) and hold nothing focusable.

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
