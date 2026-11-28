import { Area, AreaChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatCalendarDate, formatCalendarWeekday } from "@/lib/date"

import {
  countRecentApplications,
  type DailyApplications,
} from "@/features/registrations/lib/overviewSummary"

const CONFIG = {
  count: { label: "Nové přihlášky", color: "var(--chart-1)" },
} satisfies ChartConfig

// Values are written on the points only while they stay legible.
const MAX_LABELLED_DAYS = 14
const RECENT_DAYS = 7

const shortDate = (date: string) => {
  const [, month, day] = date.split("-")
  return `${Number(day)}. ${Number(month)}.`
}

export function ApplicationsTrendChart({ days }: { days: DailyApplications[] }) {
  const total = days.reduce((sum, day) => sum + day.count, 0)
  const recent = countRecentApplications(days, RECENT_DAYS)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Vývoj přihlášek</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {days.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Zatím nedorazila žádná přihláška, vývoj se zobrazí po první z nich.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
                <p className="text-h2">
                  {total} <span className="text-sm text-muted-foreground">celkem</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {recent} za posledních {RECENT_DAYS} dní
                </p>
              </div>
              <ChartContainer
                config={CONFIG}
                className="h-56 w-full"
                role="img"
                aria-label={`Počet nových přihlášek po dnech, celkem ${total}`}
              >
                <AreaChart
                  data={days}
                  margin={{ top: 20, left: 4, right: 12 }}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={shortDate}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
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
                          return date
                            ? `${formatCalendarWeekday(date)} ${formatCalendarDate(date)}`
                            : null
                        }}
                      />
                    }
                  />
                  <Area
                    dataKey="count"
                    type="linear"
                    stroke="var(--color-count)"
                    strokeWidth={2}
                    fill="var(--color-count)"
                    fillOpacity={0.15}
                    dot={{ r: 3, fill: "var(--color-count)" }}
                  >
                    {days.length <= MAX_LABELLED_DAYS ? (
                      <LabelList
                        dataKey="count"
                        position="top"
                        offset={8}
                        className="fill-foreground text-xs font-medium"
                      />
                    ) : null}
                  </Area>
                </AreaChart>
              </ChartContainer>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
