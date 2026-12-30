import { formatCzk } from "@/lib/money"

type ColumnAmountProps = {
  /** The column's box, as Recharts hands it to a label. */
  x?: number | string
  y?: number | string
  width?: number | string
  value?: unknown
  /** A narrow column takes the currency on its own line. */
  isStacked: boolean
}

// The exact amount above a column of the chart.
export function ColumnAmount({ x, y, width, value, isStacked }: ColumnAmountProps) {
  const center = Number(x) + Number(width) / 2
  const amount = formatCzk(Number(value))
  const lines = isStacked ? [amount.replace(/\sKč$/, ""), "Kč"] : [amount]
  return (
    <g data-column-amount>
      <text
        textAnchor="middle"
        fill="var(--foreground)"
        className="text-xs font-medium tabular-nums"
      >
        {lines.map((line, index) => (
          <tspan
            key={line}
            x={center}
            y={Number(y) - 6 - (lines.length - 1 - index) * 14}
          >
            {index < lines.length - 1 ? `${line} ` : line}
          </tspan>
        ))}
      </text>
    </g>
  )
}
