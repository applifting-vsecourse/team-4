import { Notice } from "@/components/Notice"

/** Told before the payment: the test environment charges nothing. */
export function TestPaymentNotice() {
  return (
    <Notice
      tone="info"
      role="status"
      title="Testovací provoz: peníze se nestrhávají."
    />
  )
}
