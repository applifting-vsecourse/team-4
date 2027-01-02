import { isOutcomeUnknown, readApiError } from "@/lib/apiError"

export type ExpenseSaveError = {
  /** Shown above the form. */
  message: string
  /** Set when the server refused one field; shown at that field. */
  field: "paidOn" | null
}

/** Maps a refused or failed save; none of them is shown as success. */
export function describeExpenseError(error: unknown): ExpenseSaveError {
  const apiError = readApiError(error)
  if (apiError.code === "paid_on_future") {
    return {
      message: apiError.message ?? "Datum zaplacení nesmí být v budoucnosti.",
      field: "paidOn",
    }
  }
  if (apiError.code === "submission_key_reused") {
    return {
      message:
        "Výdaj se uložil už napoprvé s původními údaji, další se nezapsal. Zavřete dialog a opravte ho v seznamu výdajů.",
      field: null,
    }
  }
  if (apiError.status === 404) {
    return { message: "Výdaj už není dostupný. Nic se neuložilo.", field: null }
  }
  if (apiError.status === 400 && apiError.message) {
    return { message: apiError.message, field: null }
  }
  if (isOutcomeUnknown(error)) {
    return {
      message:
        "Nevíme, jestli se změna uložila. Zkuste to znovu, nic se nezapíše dvakrát. Pokud dialog zavřete, zkontrolujte nejdřív seznam výdajů.",
      field: null,
    }
  }
  return {
    message: "Výdaj se nepodařilo uložit. Zadané údaje zůstávají, zkuste to prosím znovu.",
    field: null,
  }
}
