import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { formatCzk } from "@/lib/money"

import { type EconomySummary } from "@/features/economy/api/economySchemas"

type EconomyChartProps = { summary: EconomySummary }

// Three bars on one scale. Each keeps its name and amount as text, so a zero
// reads as a value and the chart needs no tooltip.
export function EconomyChart({ summary }: EconomyChartProps) {
  const bars = [
    { label: "Očekávané příjmy", valueMinor: summary.expectedIncomeMinor },
    { label: "Skutečné příjmy po vratkách", valueMinor: summary.actualIncomeMinor },
    { label: "Zaplacené výdaje", valueMinor: summary.expensesMinor },
  ]
  const max = Math.max(1, ...bars.map((bar) => bar.valueMinor))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Příjmy a výdaje</CardTitle>
      </CardHeader>
      <CardContent>
        <ul
          aria-label="Porovnání příjmů a výdajů"
          className="space-y-4"
        >
          {bars.map((bar) => (
            <li
              key={bar.label}
              className="space-y-1"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
                <span className="text-muted-foreground">{bar.label}</span>
                <span className="font-mono font-medium tabular-nums">
                  {formatCzk(bar.valueMinor)}
                </span>
              </div>
              <Progress
                aria-hidden
                value={(Math.max(0, bar.valueMinor) / max) * 100}
              />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
