import { Link, useNavigate } from "@tanstack/react-router"
import { Bar, BarChart, XAxis, YAxis } from "recharts"

import { ROUTES } from "@/app/routes"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatCzk } from "@/lib/money"

import { OverviewStatisticsCard } from "@/features/registrations/components/EventOverviewSummary/OverviewStatisticsCard"
import { type TermMoney } from "@/features/registrations/lib/overviewCharts"

type MoneyByTermChartProps = {
  organizationId: string
  eventId: string
  terms: TermMoney[]
}

const CONFIG = {
  paidMinor: { label: "Přijato (Kč)", color: "var(--chart-1)" },
  remainingMinor: { label: "Zbývá doplatit (Kč)", color: "var(--chart-5)" },
} satisfies ChartConfig

// Amounts retain the existing proportional assignment to confirmed terms.
export function MoneyByTermChart({ organizationId, eventId, terms }: MoneyByTermChartProps) {
  const navigate = useNavigate()
  const shown = terms
    .filter((entry) => entry.paidMinor + entry.remainingMinor > 0)
    .toSorted((a, b) => b.remainingMinor - a.remainingMinor)
    .map((entry) => ({ ...entry, label: entry.term.label }))
  const open = (termId: string) =>
    void navigate({
      to: ROUTES.eventRegistrations,
      params: { organizationId, eventId },
      search: { termId },
    })

  return (
    <OverviewStatisticsCard
      title="Platby podle termínů"
      summary="Částky podle potvrzených účastí v termínech (Kč)."
    >
      {shown.length === 0 ? (
        <p className="my-auto text-sm text-muted-foreground">
          Zatím není co platit, částky se zobrazí po prvním potvrzení.
        </p>
      ) : (
        <div className="flex flex-1 flex-col gap-3">
          <ChartContainer
            config={CONFIG}
            className="aspect-auto min-h-32 w-full flex-1"
            role="img"
            aria-label="Přijaté a zbývající částky podle termínů v Kč"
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
                axisLine={false}
                tickLine={false}
                tick={{
                  width: 120,
                  fill: "var(--muted-foreground)",
                  fontSize: 12,
                  breakAll: true,
                }}
                width={128}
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
                />
              ))}
            </BarChart>
          </ChartContainer>
          {/* Keep exact values and term destinations available without duplicating the chart visually. */}
          <ul className="sr-only focus-within:not-sr-only">
            {shown.map((entry) => (
              <li key={entry.term.id}>
                <Link
                  to={ROUTES.eventRegistrations}
                  params={{ organizationId, eventId }}
                  search={{ termId: entry.term.id }}
                  className="focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {entry.label}: přijato {formatCzk(entry.paidMinor)}, zbývá doplatit{" "}
                  {formatCzk(entry.remainingMinor)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </OverviewStatisticsCard>
  )
}
