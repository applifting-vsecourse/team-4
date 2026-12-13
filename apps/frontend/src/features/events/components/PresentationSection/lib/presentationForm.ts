import { z } from "zod"

import { toE164 } from "@/lib/phone"

import { type PublicContact } from "@/features/events/api/eventSchemas"

export const MAX_PHOTOS = 4
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"]

const PHONE_MESSAGE = "Zadejte telefon s mezinárodní předvolbou, např. +420 777 123 456."

export const presentationSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Vyplňte popis.")
    .max(5000, "Popis může mít nejvýše 5000 znaků."),
  conditions: z.string().trim().max(2000, "Podmínky mohou mít nejvýše 2000 znaků."),
  contactName: z.string().trim().max(200, "Jméno může mít nejvýše 200 znaků."),
  contactEmail: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || z.string().email().safeParse(value).success,
      "Zadejte platný e-mail.",
    )
    .max(320, "E-mail může mít nejvýše 320 znaků."),
  contactPhone: z
    .string()
    .trim()
    .refine((value) => value === "" || toE164(value) !== null, PHONE_MESSAGE),
})

export type PresentationFormValues = z.infer<typeof presentationSchema>
export type PresentationField = keyof PresentationFormValues

export const toPresentationValues = (event: {
  description: string
  conditions: string
  contact: PublicContact | null
}): PresentationFormValues => ({
  description: event.description,
  conditions: event.conditions,
  contactName: event.contact?.name ?? "",
  contactEmail: event.contact?.email ?? "",
  contactPhone: event.contact?.phone ?? "",
})

export type PresentationPhoto = {
  id: string
  alt: string
  /** `undefined` while loading, `null` when it could not be loaded. */
  src: string | null | undefined
}
