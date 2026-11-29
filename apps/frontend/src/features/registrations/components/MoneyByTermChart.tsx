import { Link, useNavigate } from "@tanstack/react-router"
import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts"

import { ROUTES } from "@/app/routes"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatCzk } from "@/lib/money"

import { type TermMoney } from "@/features/registrations/lib/overviewCharts"

type MoneyByTermChartProps = {
  organizationId: string
  eventId: string
  terms: TermMoney[]
}

const CONFIG = {
  paidMinor: { label: "Přijato", color: "var(--chart-3)" },
  remainingMinor: { label: "Zbývá doplatit", color: "var(--chart-4)" },
} satisfies ChartConfig

// More terms would make the card taller than its neighbour.
const MAX_TERMS = 4

const compact = new Intl.NumberFormat("cs-CZ", { notation: "compact", maximumFractionDigits: 1 })
// A zero segment has no room for its value.
const label = (minor: unknown) => (Number(minor) > 0 ? compact.format(Number(minor) / 100) : "")

// Peníze po termínech: what each term received and still lacks, the term that
// owes most first. A bar opens that term's registrations.
export function MoneyByTermChart({ organizationId, eventId, terms }: MoneyByTermChartProps) {
  const navigate = useNavigate()
  const shown = terms
    .filter((entry) => entry.paidMinor + entry.remainingMinor > 0)
    .toSorted((a, b) => b.remainingMinor - a.remainingMinor)
    .slice(0, MAX_TERMS)
    .map((entry) => ({ ...entry, label: entry.term.label }))
  const open = (termId: string) =>
    void navigate({
      to: ROUTES.eventRegistrations,
      params: { organizationId, eventId },
      search: { termId },
    })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Peníze po termínech</CardTitle>
      </CardHeader>
      <CardContent>
        {shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Zatím není co platit, částky se zobrazí po prvním potvrzení.
          </p>
        ) : (
          <div className="space-y-3">
            {terms.length > shown.length ? (
              <p className="text-sm text-muted-foreground">
                Termíny s nejvyšším dluhem ze {terms.length}.
              </p>
            ) : null}
            <ChartContainer
              config={CONFIG}
              className="aspect-auto h-48 w-full"
              role="img"
              aria-label="Přijaté a zbývající platby podle termínů"
            >
              <BarChart
                data={shown}
                layout="vertical"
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
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => (
                        <span className="flex w-full justify-between gap-4">
                          <span className="text-muted-foreground">
                            {CONFIG[name as keyof typeof CONFIG]?.label}
                          </span>
                          <span className="font-mono font-medium tabular-nums">
                            {formatCzk(Number(value))}
                          </span>
                        </span>
                      )}
                    />
                  }
                />
                <ChartLegend content={<ChartLegendContent />} />
                {(["paidMinor", "remainingMinor"] as const).map((key) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    stackId="money"
                    fill={`var(--color-${key})`}
                    cursor="pointer"
                    onClick={(bar) => open((bar.payload as { term: { id: string } }).term.id)}
                  >
                    <LabelList
                      dataKey={key}
                      position="center"
                      formatter={label}
                      className="fill-background text-xs font-semibold"
                    />
                  </Bar>
                ))}
              </BarChart>
            </ChartContainer>
            {/* The chart is an image for assistive technology; its terms are also links. */}
            <ul className="sr-only focus-within:not-sr-only">
              {shown.map((entry) => (
                <li key={entry.term.id}>
                  <Link
                    to={ROUTES.eventRegistrations}
                    params={{ organizationId, eventId }}
                    search={{ termId: entry.term.id }}
                  >
                    {entry.label}: přijato {formatCzk(entry.paidMinor)}, zbývá{" "}
                    {formatCzk(entry.remainingMinor)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
