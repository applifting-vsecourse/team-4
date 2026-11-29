import type { PaymentStatus, TermStatus } from "@/features/brand/data"

// One badge shape in G: a tinted pill without a border. Colour carries the meaning: green settled,
// orange needs attention, neutral for everything else. What is still owed stands out in the
// amount, so an unpaid registration needs no louder badge.
export const TERM_TONE = {
  confirmed: "success",
  waitlisted: "warning",
  pending: "secondary",
  cancelled: "secondary",
} as const satisfies Record<TermStatus, string>

export const PAYMENT_TONE = {
  none: "secondary",
  unpaid: "secondary",
  partial: "warning",
  paid: "success",
} as const satisfies Record<PaymentStatus, string>
