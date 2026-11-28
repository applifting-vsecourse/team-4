import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatCalendarDate } from "@/lib/date"

import { type DailyApplications } from "@/features/registrations/lib/overviewSummary"

const CONFIG = {
  count: { label: "Nové přihlášky", color: "var(--chart-1)" },
} satisfies ChartConfig

// Values are written on the bars only while they stay legible.
const MAX_LABELLED_DAYS = 14

const shortDate = (date: string) => {
  const [, month, day] = date.split("-")
  return `${Number(day)}. ${Number(month)}.`
}

export function ApplicationsTrendChart({ days }: { days: DailyApplications[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Vývoj přihlášek</CardTitle>
      </CardHeader>
      <CardContent>
        {days.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Zatím nedorazila žádná přihláška, vývoj se zobrazí po první z nich.
          </p>
        ) : (
          <ChartContainer
            config={CONFIG}
            className="h-56 w-full"
            role="img"
            aria-label={`Počet nových přihlášek po dnech, celkem ${days.reduce((sum, day) => sum + day.count, 0)}`}
          >
            <BarChart
              data={days}
              margin={{ top: 16 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={shortDate}
                tickLine={false}
                axisLine={false}
                minTickGap={16}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                width={28}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => {
                      const date = (payload[0]?.payload as DailyApplications | undefined)?.date
                      return date ? formatCalendarDate(date) : null
                    }}
                  />
                }
              />
              <Bar
                dataKey="count"
                fill="var(--color-count)"
                radius={4}
              >
                {days.length <= MAX_LABELLED_DAYS ? (
                  <LabelList
                    dataKey="count"
                    position="top"
                    className="fill-foreground text-xs"
                  />
                ) : null}
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
