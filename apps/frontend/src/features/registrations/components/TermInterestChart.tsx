import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatBeds } from "@/lib/beds"
import { formatCalendarRange } from "@/lib/date"

import { type TermOccupancy } from "@/features/registrations/lib/overviewSummary"

const CONFIG = {
  confirmed: { label: "Potvrzení", color: "var(--chart-1)" },
  pending: { label: "Čekají na vyhodnocení", color: "var(--chart-4)" },
  free: { label: "Volná místa", color: "var(--chart-5)" },
} satisfies ChartConfig

const SERIES = Object.keys(CONFIG) as (keyof typeof CONFIG)[]

// A zero segment has no room for its value.
const hideZero = (value: unknown) => (Number(value) > 0 ? String(value) : "")

export function TermInterestChart({ terms }: { terms: TermOccupancy[] }) {
  const rows = terms.map(({ term, confirmed, pending, waitlisted }) => ({
    id: term.id,
    label: term.label,
    dates: formatCalendarRange(term.startDate, term.endDate),
    capacity: term.capacity,
    confirmed,
    pending,
    waitlisted,
    // Waiting people may exceed the capacity; the free places never go negative.
    free: Math.max(0, term.capacity - confirmed - pending),
  }))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Zájem o termíny</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <ChartContainer
            config={CONFIG}
            className="aspect-auto h-64 w-full"
            role="img"
            aria-label="Potvrzení, čekající na vyhodnocení a volná místa podle termínů"
          >
            <BarChart
              data={rows}
              layout="vertical"
              barCategoryGap="20%"
              margin={{ left: 0, right: 8 }}
            >
              <XAxis
                type="number"
                hide
              />
              <YAxis
                type="category"
                dataKey="label"
                tickLine={false}
                axisLine={false}
                width={72}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              {SERIES.map((key, index) => (
                <Bar
                  key={key}
                  dataKey={key}
                  stackId="term"
                  fill={`var(--color-${key})`}
                  radius={index === SERIES.length - 1 ? [0, 6, 6, 0] : 0}
                >
                  <LabelList
                    dataKey={key}
                    position="center"
                    formatter={hideZero}
                    className="fill-background text-xs font-semibold"
                  />
                </Bar>
              ))}
            </BarChart>
          </ChartContainer>
          <ul className="space-y-1 text-sm">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap justify-between gap-x-4"
              >
                <span>
                  {row.label} <span className="text-muted-foreground">({row.dates})</span>
                </span>
                <span className="text-muted-foreground">
                  kapacita {formatBeds(row.capacity)}
                  {row.free > 0 ? `, volno ${row.free}` : ""}
                  {row.waitlisted > 0 ? `, náhradníků ${row.waitlisted}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}
