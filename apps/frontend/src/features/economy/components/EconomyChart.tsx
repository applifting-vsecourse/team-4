import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"
import { useIsMobile } from "@/hooks/useIsMobile"
import { formatCzk } from "@/lib/money"

import { type EconomySummary } from "@/features/economy/api/economySchemas"
import { ColumnAmount } from "@/features/economy/components/ColumnAmount"

type EconomyChartProps = { summary: EconomySummary }

const CONFIG = {
  expected: { label: "Očekávané příjmy", color: "var(--chart-2)" },
  actual: { label: "Skutečné příjmy po vratkách", color: "var(--chart-1)" },
  expenses: { label: "Zaplacené výdaje", color: "var(--chart-3)" },
} satisfies ChartConfig

// The top of the scale when everything is zero, so the axis still reads in CZK.
const MIN_SCALE_MINOR = 100_000

// Three columns on one scale. Names and exact amounts are always drawn, so the
// chart needs no tooltip; the list repeats them for screen readers.
export function EconomyChart({ summary }: EconomyChartProps) {
  const isMobile = useIsMobile()
  const amounts = {
    expected: summary.expectedIncomeMinor,
    actual: summary.actualIncomeMinor,
    expenses: summary.expensesMinor,
  }
  const columns = (Object.keys(CONFIG) as (keyof typeof CONFIG)[]).map((key) => ({
    label: CONFIG[key].label,
    amountMinor: amounts[key],
    fill: `var(--color-${key})`,
  }))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Příjmy a výdaje</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer
          config={CONFIG}
          className="aspect-auto h-72 w-full"
          aria-hidden
        >
          <BarChart
            accessibilityLayer={false}
            data={columns}
            margin={{ top: 40, left: 4, right: 4 }}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              interval={0}
              height={56}
              tickLine={false}
              axisLine={false}
              tick={{ width: 96 }}
            />
            {/* A phone needs the width for the amounts; the scale stays shared. */}
            <YAxis
              hide={isMobile}
              width="auto"
              domain={[0, (max: number) => Math.max(max, MIN_SCALE_MINOR)]}
              tickFormatter={(value: number) => formatCzk(value)}
              tickLine={false}
              axisLine={false}
            />
            <Bar
              dataKey="amountMinor"
              maxBarSize={96}
              // A zero keeps a sliver of a column, so its amount is still written.
              minPointSize={2}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="amountMinor"
                content={(props) => (
                  <ColumnAmount
                    {...props}
                    isStacked={isMobile}
                  />
                )}
              />
            </Bar>
          </BarChart>
        </ChartContainer>
        {/* How the actual income came to be. */}
        <p className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
          <span>
            Přijato:{" "}
            <strong className="font-mono font-medium text-foreground tabular-nums">
              {formatCzk(summary.receivedMinor)}
            </strong>
          </span>
          <span>
            Vráceno:{" "}
            <strong className="font-mono font-medium text-foreground tabular-nums">
              {formatCzk(summary.refundedMinor)}
            </strong>
          </span>
        </p>
        <ul
          aria-label="Porovnání příjmů a výdajů"
          className="sr-only"
        >
          {columns.map((column) => (
            <li key={column.label}>
              {column.label}: {formatCzk(column.amountMinor)}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
