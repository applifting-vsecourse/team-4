import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"

import { ROUTES } from "@/app/routes"
import { CardLink } from "@/components/CardLink"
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

type ApplicationsTrendChartProps = {
  organizationId: string
  eventId: string
  days: DailyApplications[]
}

const CONFIG = {
  count: { label: "Nové přihlášky", color: "var(--chart-1)" },
} satisfies ChartConfig

// Values are written on the bars only while they stay legible.
const MAX_LABELLED_DAYS = 14
const RECENT_DAYS = 7

const shortDate = (date: string) => {
  const [, month, day] = date.split("-")
  return `${Number(day)}. ${Number(month)}.`
}

// Vývoj přihlášek: the total and the last week in numbers, then every day as a bar.
export function ApplicationsTrendChart({
  organizationId,
  eventId,
  days,
}: ApplicationsTrendChartProps) {
  const total = days.reduce((sum, day) => sum + day.count, 0)

  return (
    <CardLink
      title="Vývoj přihlášek"
      to={ROUTES.eventRegistrations}
      params={{ organizationId, eventId }}
    >
      {days.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Zatím nedorazila žádná přihláška, vývoj se zobrazí po první z nich.
        </p>
      ) : (
        <div className="flex h-full flex-col gap-3">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <p className="text-h2">
              {total} <span className="text-sm text-muted-foreground">přihlášek celkem</span>
            </p>
            <p className="text-sm text-muted-foreground">
              {countRecentApplications(days, RECENT_DAYS)} za posledních {RECENT_DAYS} dní
            </p>
          </div>
          <ChartContainer
            config={CONFIG}
            className="aspect-auto max-h-96 min-h-48 w-full flex-1"
            role="img"
            aria-label={`Počet nových přihlášek po dnech, celkem ${total}`}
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
              <Bar
                dataKey="count"
                fill="var(--color-count)"
                radius={4}
              >
                {days.length <= MAX_LABELLED_DAYS ? (
                  <LabelList
                    dataKey="count"
                    position="top"
                    className="fill-foreground text-xs font-medium"
                  />
                ) : null}
              </Bar>
            </BarChart>
          </ChartContainer>
        </div>
      )}
    </CardLink>
  )
}
