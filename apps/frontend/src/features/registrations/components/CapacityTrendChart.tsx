import { Link } from "@tanstack/react-router"
import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts"

import { ROUTES } from "@/app/routes"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatCalendarDate } from "@/lib/date"

import { projectFill, type CumulativePlaces } from "@/features/registrations/lib/overviewCharts"

type CapacityTrendChartProps = {
  organizationId: string
  eventId: string
  series: CumulativePlaces[]
  /** Places in all terms together. */
  capacity: number
}

const CONFIG = {
  total: { label: "Přihlášená místa", color: "var(--chart-1)" },
} satisfies ChartConfig

const daysWord = (days: number) => (days === 1 ? "den" : days < 5 ? "dny" : "dní")

const shortDate = (date: string) => {
  const [, month, day] = date.split("-")
  return `${Number(day)}. ${Number(month)}.`
}

// Vývoj přihlášek: the places asked for so far against the capacity, and when
// the capacity fills at the pace of the last week.
export function CapacityTrendChart({
  organizationId,
  eventId,
  series,
  capacity,
}: CapacityTrendChartProps) {
  const total = series.at(-1)?.total ?? 0
  const projection = projectFill(series, capacity)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Vývoj přihlášek</CardTitle>
      </CardHeader>
      <CardContent>
        {series.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Zatím nedorazila žádná přihláška, vývoj se zobrazí po první z nich.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <p className="text-h2">
                {total}{" "}
                <span className="text-sm text-muted-foreground">
                  {capacity > 0 ? `z ${capacity} míst` : "míst"}
                </span>
              </p>
              {projection.kind === "full" ? (
                <Badge variant="success">Kapacita naplněna</Badge>
              ) : null}
              {projection.kind === "daysLeft" ? (
                <Badge variant="secondary">
                  Zaplní se za ~{projection.days} {daysWord(projection.days)}
                </Badge>
              ) : null}
            </div>
            {projection.kind === "stalled" ? (
              <p className="text-sm text-muted-foreground">
                Za týden nepřišla žádná přihláška.{" "}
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
            <ChartContainer
              config={CONFIG}
              className="h-48 w-full"
              role="img"
              aria-label={`Přihlášená místa v čase, ${total} z ${capacity}`}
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
                      value: `Kapacita ${capacity}`,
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
          </div>
        )}
      </CardContent>
    </Card>
  )
}
