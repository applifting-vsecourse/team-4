import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

type MoneyProps = {
  /** In haléře, e.g. 240000 for 2 400 Kč. */
  minor: number
  /** The total of an overview, e.g. what is left to pay. */
  isEmphasised?: boolean
  /** Use when this displayed total needs stronger emphasis than medium. */
  emphasisWeight?: "medium" | "semibold"
}

// An amount in CZK; digits of equal width keep a column of amounts aligned.
export function Money({ minor, isEmphasised = false, emphasisWeight = "medium" }: MoneyProps) {
  return (
    <span
      className={cn(
        "font-mono tabular-nums",
        isEmphasised && (emphasisWeight === "semibold" ? "font-semibold" : "font-medium"),
      )}
    >
      {formatCzk(minor)}
    </span>
  )
}
