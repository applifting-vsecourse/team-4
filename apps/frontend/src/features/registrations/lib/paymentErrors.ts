import { isOutcomeUnknown, readApiError } from "@/lib/apiError"

export type PaymentSaveError = {
  /** Shown above the form. */
  message: string
  /** Set when the server refused one field; shown at that field. */
  field: "receivedOn" | null
}

/** Maps a refused or failed save; none of them is shown as success. */
export function describePaymentError(error: unknown): PaymentSaveError {
  const apiError = readApiError(error)
  if (apiError.code === "received_on_future") {
    return {
      message: apiError.message ?? "Datum přijetí nesmí být v budoucnosti.",
      field: "receivedOn",
    }
  }
  if (apiError.code === "submission_key_reused") {
    return {
      message:
        "Platba se uložila už napoprvé s původními údaji, další se nezapsala. Zavřete dialog a zkontrolujte přijaté platby.",
      field: null,
    }
  }
  if (apiError.status === 404) {
    return { message: "Přihláška už není dostupná. Platba nebyla uložena.", field: null }
  }
  if (apiError.status === 400 && apiError.message) {
    return { message: apiError.message, field: null }
  }
  if (isOutcomeUnknown(error)) {
    return {
      message:
        "Nevíme, jestli se platba uložila. Zkuste to znovu, dvakrát se nezapíše. Pokud dialog zavřete, zkontrolujte nejdřív přijaté platby.",
      field: null,
    }
  }
  return {
    message: "Platbu se nepodařilo uložit. Zůstatek se nezměnil, zkuste to prosím znovu.",
    field: null,
  }
}
