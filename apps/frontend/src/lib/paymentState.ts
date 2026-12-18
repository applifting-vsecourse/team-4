export type PaymentDisplayState = "none" | "unpaid" | "partial" | "paid" | "overpaid"

export const PAYMENT_STATE_LABELS: Record<PaymentDisplayState, string> = {
  none: "Nevyžadována",
  unpaid: "K doplacení",
  partial: "K doplacení",
  paid: "Zaplaceno",
  overpaid: "Přeplatek",
}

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
