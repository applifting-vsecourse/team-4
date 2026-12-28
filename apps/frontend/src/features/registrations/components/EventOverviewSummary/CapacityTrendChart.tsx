import { Link } from "@tanstack/react-router"
import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts"

import { ROUTES } from "@/app/routes"
import { Badge } from "@/components/ui/badge"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatBeds } from "@/lib/beds"
import { formatCalendarDate } from "@/lib/date"

import { OverviewStatisticsCard } from "@/features/registrations/components/EventOverviewSummary/OverviewStatisticsCard"
import { projectFill, type CumulativePlaces } from "@/features/registrations/lib/overviewCharts"

type CapacityTrendChartProps = {
  organizationId: string
  eventId: string
  series: CumulativePlaces[]
  /** Places in all terms together. */
  capacity: number
}

const CONFIG = {
  total: { label: "Přihlášené účasti", color: "var(--chart-1)" },
} satisfies ChartConfig

const daysWord = (days: number) => (days === 1 ? "den" : days < 5 ? "dny" : "dní")

const shortDate = (date: string) => {
  const [, month, day] = date.split("-")
  return `${Number(day)}. ${Number(month)}.`
}

// Counts non-cancelled registration-term participations, including pending and waitlisted.
export function CapacityTrendChart({
  organizationId,
  eventId,
  series,
  capacity,
}: CapacityTrendChartProps) {
  const total = series.at(-1)?.total ?? 0
  const projection = projectFill(series, capacity)

  return (
    <OverviewStatisticsCard
      title="Vývoj přihlášek"
      summary={
        series.length > 0 ? (
          <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="font-semibold text-foreground">{total} přihlášených účastí</span>
            <span>Kapacita: {formatBeds(capacity)}</span>
          </p>
        ) : null
      }
    >
      {series.length === 0 ? (
        <p className="my-auto text-sm text-muted-foreground">
          Zatím nedorazila žádná přihláška, vývoj se zobrazí po první z nich.
        </p>
      ) : (
        <div className="flex flex-1 flex-col gap-3">
          <ChartContainer
            config={CONFIG}
            className="aspect-auto min-h-32 w-full flex-1"
            role="img"
            aria-label={`Vývoj přihlášených účastí v čase: ${total} přihlášených účastí, kapacita ${formatBeds(capacity)}`}
          >
            <AreaChart
              data={series}
              margin={{ top: 16, left: 4, right: 12 }}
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
                domain={[0, Math.max(capacity, total)]}
                tickLine={false}
                axisLine={false}
                width={32}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => {
                      const date = (payload[0]?.payload as CumulativePlaces | undefined)?.date
                      return date ? formatCalendarDate(date) : null
                    }}
                  />
                }
              />
              {capacity > 0 ? (
                <ReferenceLine
                  y={capacity}
                  stroke="var(--chart-5)"
                  strokeDasharray="4 4"
                  label={{
                    value: `Kapacita ${formatBeds(capacity)}`,
                    position: "insideBottomRight",
                    className: "fill-muted-foreground text-xs",
                  }}
                />
              ) : null}
              <Area
                dataKey="total"
                type="stepAfter"
                stroke="var(--color-total)"
                strokeWidth={2}
                fill="var(--color-total)"
                fillOpacity={0.15}
              />
            </AreaChart>
          </ChartContainer>
          {projection.kind === "full" ? (
            <Badge
              variant="secondary"
              className="self-start"
            >
              Poptávka dosáhla kapacity
            </Badge>
          ) : null}
          {projection.kind === "daysLeft" ? (
            <Badge
              variant="secondary"
              className="self-start"
            >
              Poptávka dosáhne kapacity za ~{projection.days} {daysWord(projection.days)}
            </Badge>
          ) : null}
          {projection.kind === "stalled" ? (
            <p className="text-sm text-muted-foreground">
              Za poslední týden nevzrostl čistý počet přihlášených účastí.{" "}
              <Link
                to={ROUTES.eventSettings}
                params={{ organizationId, eventId }}
                hash="publication-heading"
                className="font-medium text-foreground underline underline-offset-4"
              >
                Zkontrolovat zveřejnění
              </Link>
            </p>
          ) : null}
        </div>
      )}
    </OverviewStatisticsCard>
  )
}
