import { Badge } from "@/components/ui/badge"

export type PaymentDisplayState = "none" | "unpaid" | "partial" | "paid" | "overpaid"

export const PAYMENT_STATE_LABELS: Record<PaymentDisplayState, string> = {
  none: "Nevyžadována",
  unpaid: "K doplacení",
  partial: "K doplacení",
  paid: "Zaplaceno",
  overpaid: "Přeplatek",
}

const VARIANTS = {
  none: "muted",
  unpaid: "destructive-subtle",
  partial: "destructive-subtle",
  paid: "success",
  overpaid: "warning",
} as const

export const PAYMENT_FILTER_OPTIONS = [
  { value: "owing", label: PAYMENT_STATE_LABELS.unpaid },
  { value: "paid", label: PAYMENT_STATE_LABELS.paid },
  { value: "overpaid", label: PAYMENT_STATE_LABELS.overpaid },
  { value: "none", label: PAYMENT_STATE_LABELS.none },
] as const

export function paymentDisplayState(dueMinor: number, paidMinor: number): PaymentDisplayState {
  if (dueMinor === 0 && paidMinor === 0) return "none"
  if (paidMinor > dueMinor) return "overpaid"
  if (paidMinor === dueMinor) return "paid"
  return paidMinor === 0 ? "unpaid" : "partial"
}

export function PaymentStateBadge({ state }: { state: PaymentDisplayState }) {
  return <Badge variant={VARIANTS[state]}>{PAYMENT_STATE_LABELS[state]}</Badge>
}
