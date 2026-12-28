import { Badge } from "@/components/ui/badge"
import { PAYMENT_STATE_LABELS, type PaymentDisplayState } from "@/lib/paymentState"

const VARIANTS = {
  none: "muted",
  unpaid: "destructive-subtle",
  partial: "destructive-subtle",
  paid: "success",
  overpaid: "warning",
} as const

export function PaymentStateBadge({ state }: { state: PaymentDisplayState }) {
  return <Badge variant={VARIANTS[state]}>{PAYMENT_STATE_LABELS[state]}</Badge>
}
