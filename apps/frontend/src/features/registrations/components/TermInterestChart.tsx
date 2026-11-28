import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

import { type TermOccupancy } from "@/features/registrations/lib/overviewSummary"

const CONFIG = {
  capacity: { label: "Kapacita", color: "var(--chart-5)" },
  confirmed: { label: "Potvrzení", color: "var(--chart-1)" },
  pending: { label: "Čekají na vyhodnocení", color: "var(--chart-4)" },
  waitlisted: { label: "Náhradníci", color: "var(--chart-3)" },
} satisfies ChartConfig

const SERIES = Object.keys(CONFIG) as (keyof typeof CONFIG)[]

export function TermInterestChart({ terms }: { terms: TermOccupancy[] }) {
  const data = terms.map(({ term, confirmed, pending, waitlisted }) => ({
    label: term.label,
    capacity: term.capacity,
    confirmed,
    pending,
    waitlisted,
  }))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Zájem o termíny</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer
          config={CONFIG}
          className="h-56 w-full"
          role="img"
          aria-label="Kapacita, potvrzené účasti, čekající na vyhodnocení a náhradníci podle termínů"
        >
          <BarChart
            data={data}
            margin={{ top: 16 }}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={28}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            {SERIES.map((key) => (
              <Bar
                key={key}
                dataKey={key}
                fill={`var(--color-${key})`}
                radius={4}
              >
                <LabelList
                  dataKey={key}
                  position="top"
                  formatter={(value: unknown) => (Number(value) > 0 ? String(value) : "")}
                  className="fill-foreground text-xs"
                />
              </Bar>
            ))}
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
