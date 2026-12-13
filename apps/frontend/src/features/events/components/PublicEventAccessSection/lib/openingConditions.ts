import { type OpeningBlocker } from "@/features/events/api/eventSchemas"

export type Condition = {
  blocker: OpeningBlocker
  label: string
  fixIn: "edit" | "terms" | "payments"
}

export const CONDITIONS: Condition[] = [
  { blocker: "name", label: "Název akce", fixIn: "edit" },
  { blocker: "description", label: "Popis akce", fixIn: "edit" },
  { blocker: "location", label: "Místo konání", fixIn: "edit" },
  { blocker: "terms", label: "Alespoň jeden termín", fixIn: "terms" },
  {
    blocker: "paymentSettings",
    label: "Číslo účtu a počet dní do připomenutí platby",
    fixIn: "payments",
  },
]

// Every term costs 0 Kč: no bank account or reminder is needed (S3-C04).
const FREE_PAYMENT_CONDITION: Condition = {
  blocker: "paymentSettings",
  label: "Platební údaje nejsou potřeba, všechny termíny jsou zdarma",
  fixIn: "payments",
}

// With only 0 Kč terms "s cenou" would mislead, and no payment data is needed.
export const freeCondition = (condition: Condition): Condition =>
  condition.blocker === "paymentSettings"
    ? FREE_PAYMENT_CONDITION
    : condition.blocker === "terms"
      ? { ...condition, label: "Alespoň jeden termín (zdarma)" }
      : condition
