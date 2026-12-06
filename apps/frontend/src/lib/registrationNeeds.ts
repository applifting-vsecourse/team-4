import { z } from "zod"

export const transportChoiceSchema = z.enum(["own", "shared"])
export const dietChoiceSchema = z.enum(["vegetarian", "vegan", "gluten_free", "lactose_free"])

export type TransportChoice = z.infer<typeof transportChoiceSchema>
export type DietChoice = z.infer<typeof dietChoiceSchema>

/** Transport, diet and health values shared by registration and meal views. */
export const registrationNeedsSchema = z.object({
  transportThere: transportChoiceSchema.nullable(),
  transportThereNote: z.string(),
  transportBack: transportChoiceSchema.nullable(),
  transportBackNote: z.string(),
  /** Explicit "Bez omezení"; never together with a diet choice. */
  hasNoDietRestriction: z.boolean(),
  diet: z.array(dietChoiceSchema),
  dietNote: z.string(),
  health: z.string(),
})

export type RegistrationNeeds = z.infer<typeof registrationNeedsSchema>
