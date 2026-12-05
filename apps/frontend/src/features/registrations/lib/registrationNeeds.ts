import { z } from "zod"

import {
  dietChoiceSchema,
  registrationNeedsSchema,
  type DietChoice,
  type RegistrationNeeds,
  type SelectableTerm,
  type TransportChoice,
  type TransportDirection,
} from "@/features/registrations/api/registrationSchemas"

// Transport each way (S5-03), diet and health (F63): the limits the server
// enforces, how the form compares them and how both detail views word them.

export const TRANSPORT_LABELS: Record<TransportChoice, string> = {
  own: "Vlastní doprava",
  shared: "Společná doprava",
}

export const DIRECTION_LABELS: Record<TransportDirection, string> = {
  there: "Tam",
  back: "Zpět",
}

/** The choice and note fields of a direction. */
export const TRANSPORT_FIELDS = {
  there: { choice: "transportThere", note: "transportThereNote" },
  back: { choice: "transportBack", note: "transportBackNote" },
} as const satisfies Record<
  TransportDirection,
  { choice: keyof RegistrationNeeds; note: keyof RegistrationNeeds }
>

export const DIET_LABELS: Record<DietChoice, string> = {
  vegetarian: "Vegetariánská",
  vegan: "Veganská",
  gluten_free: "Bezlepková",
  lactose_free: "Bezlaktózová",
}

export const DIET_CHOICES = dietChoiceSchema.options

export const NOT_PROVIDED = "Neuvedeno"

export const NO_DIET_RESTRICTION = "Bez omezení"

/** Terms form one continuous stay when their inclusive date ranges touch on adjacent days. */
export function hasAdjacentTerms(terms: Pick<SelectableTerm, "startDate" | "endDate">[]) {
  const sorted = [...terms].sort((a, b) => a.startDate.localeCompare(b.startDate))
  return sorted.some((term, index) => {
    const next = sorted[index + 1]
    return (
      next !== undefined &&
      Date.parse(`${term.endDate}T00:00:00.000Z`) + 86_400_000 ===
        Date.parse(`${next.startDate}T00:00:00.000Z`)
    )
  })
}

export type RegistrationNeedsErrors = Partial<
  Record<
    | "transportThere"
    | "transportThereNote"
    | "transportBack"
    | "transportBackNote"
    | "diet"
    | "dietNote"
    | "health",
    string
  >
>

export const registrationNeedsFormSchema = registrationNeedsSchema
  .extend({
    transportThereNote: z
      .string()
      .trim()
      .max(500, "Poznámka k dopravě tam může mít nejvýše 500 znaků."),
    transportBackNote: z
      .string()
      .trim()
      .max(500, "Poznámka k dopravě zpět může mít nejvýše 500 znaků."),
    dietNote: z.string().trim().max(500, "Poznámka ke stravě může mít nejvýše 500 znaků."),
    health: z.string().trim().max(2000, "Zdravotní omezení mohou mít nejvýše 2000 znaků."),
  })
  .refine((needs) => !(needs.hasNoDietRestriction && needs.diet.length > 0), {
    path: ["diet"],
    message: "„Bez omezení“ nejde vybrat spolu s jinou volbou stravy.",
  })

export const TRANSPORT_REQUIRED = {
  there: "Vyberte vlastní, nebo společnou dopravu tam.",
  back: "Vyberte vlastní, nebo společnou dopravu zpět.",
} as const

/** A new registration chooses the transport each way (S5-03). */
export const newRegistrationNeedsSchema = registrationNeedsFormSchema.superRefine(
  (needs, context) => {
    if (needs.transportThere === null) {
      context.addIssue({
        code: "custom",
        path: ["transportThere"],
        message: TRANSPORT_REQUIRED.there,
      })
    }
    if (needs.transportBack === null) {
      context.addIssue({
        code: "custom",
        path: ["transportBack"],
        message: TRANSPORT_REQUIRED.back,
      })
    }
  },
)

/** The same checks as the server; empty when the needs can be saved. */
export function validateNeeds(needs: RegistrationNeeds): RegistrationNeedsErrors {
  const result = registrationNeedsFormSchema.safeParse(needs)
  if (result.success) return {}
  const errors: RegistrationNeedsErrors = {}
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof RegistrationNeedsErrors
    errors[field] ??= issue.message
  }
  return errors
}

/** Trimmed text and the diet in a fixed order, as the server stores them. */
export const normalizeNeeds = (needs: RegistrationNeeds): RegistrationNeeds => ({
  transportThere: needs.transportThere,
  transportThereNote: needs.transportThereNote.trim(),
  transportBack: needs.transportBack,
  transportBackNote: needs.transportBackNote.trim(),
  hasNoDietRestriction: needs.hasNoDietRestriction,
  diet: DIET_CHOICES.filter((choice) => needs.diet.includes(choice)),
  dietNote: needs.dietNote.trim(),
  health: needs.health.trim(),
})

export const sameNeeds = (a: RegistrationNeeds, b: RegistrationNeeds) =>
  JSON.stringify(normalizeNeeds(a)) === JSON.stringify(normalizeNeeds(b))

/** E.g. "Společná doprava · Nastupujeme v Pardubicích."; "Neuvedeno" when empty. */
export function formatTransport(
  needs: Omit<RegistrationNeeds, "health">,
  direction: TransportDirection,
) {
  const fields = TRANSPORT_FIELDS[direction]
  const choice = needs[fields.choice]
  const parts = [choice ? TRANSPORT_LABELS[choice] : "", needs[fields.note]]
  return parts.filter(Boolean).join(" · ") || NOT_PROVIDED
}

/** E.g. "Vegetariánská, Bezlaktózová · Bez ořechů."; empty never reads "Bez omezení". */
export function formatDiet(needs: Omit<RegistrationNeeds, "health">) {
  const choices = needs.hasNoDietRestriction
    ? NO_DIET_RESTRICTION
    : needs.diet.map((choice) => DIET_LABELS[choice]).join(", ")
  return [choices, needs.dietNote].filter(Boolean).join(" · ") || NOT_PROVIDED
}

export const formatHealth = (needs: RegistrationNeeds) => needs.health || NOT_PROVIDED
