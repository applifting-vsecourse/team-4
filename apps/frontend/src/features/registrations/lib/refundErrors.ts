import { isOutcomeUnknown, readApiError } from "@/lib/apiError"
import { formatCzk } from "@/lib/money"

export type RefundSaveError = {
  /** Shown above the form. */
  message: string
  /** Set when the server refused one field; shown at that field. */
  field: "refundedOn" | "amount" | null
}

/** Maps a refused or failed save; none of them is shown as success. */
export function describeRefundError(error: unknown): RefundSaveError {
  const apiError = readApiError(error)
  if (apiError.code === "refunded_on_future") {
    return {
      message: apiError.message ?? "Datum vrácení nesmí být v budoucnosti.",
      field: "refundedOn",
    }
  }
  if (apiError.code === "refund_exceeds_payments") {
    return {
      message: "Vratka nesmí být vyšší než dosud nevrácené evidované platby přihlášky.",
      field: "amount",
    }
  }
  if (apiError.code === "submission_key_reused") {
    return {
      message:
        "Vratka se uložila už napoprvé s původními údaji, další se nezapsala. Zavřete dialog a opravte ji v seznamu vratek.",
      field: null,
    }
  }
  if (apiError.status === 404) {
    return { message: "Vratka už není dostupná. Nic se neuložilo.", field: null }
  }
  if (apiError.status === 400 && apiError.message) {
    return { message: apiError.message, field: null }
  }
  if (isOutcomeUnknown(error)) {
    return {
      message:
        "Nevíme, jestli se změna uložila. Zkuste to znovu, nic se nezapíše dvakrát. Pokud dialog zavřete, zkontrolujte nejdřív seznam vratek.",
      field: null,
    }
  }
  return {
    message: "Vratku se nepodařilo uložit. Evidence se nezměnila, zkuste to prosím znovu.",
    field: null,
  }
}

/** What the payments of a registration still hold, for the hint beside the amount. */
export function refundableMinor(registration: {
  payments: { amountMinor: number }[]
  refunds: { amountMinor: number }[]
}): number {
  return (
    registration.payments.reduce((sum, payment) => sum + payment.amountMinor, 0) -
    registration.refunds.reduce((sum, refund) => sum + refund.amountMinor, 0)
  )
}

export const refundLimitHint = (minor: number) => `Lze vrátit nejvýše ${formatCzk(minor)}.`
