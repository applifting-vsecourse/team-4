import { z } from "zod"

import { toE164 } from "@/lib/phone"
import { PHONE_FIELD_MESSAGE } from "@/lib/phoneCountries"

import type { FormQuestion } from "@/features/registrations/api/questionSchemas"
import {
  genderOtherSchema,
  genderSchema,
  NO_NEEDS,
} from "@/features/registrations/api/registrationSchemas"
import { GENDER_REQUIRED } from "@/features/registrations/lib/gender"
import { CONDITIONS_MESSAGE } from "@/features/registrations/lib/registrationErrors"
import { newRegistrationNeedsSchema } from "@/features/registrations/lib/registrationNeeds"

const baseSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "Vyplňte jméno.")
    .max(100, "Jméno může mít nejvýše 100 znaků."),
  lastName: z
    .string()
    .trim()
    .min(1, "Vyplňte příjmení.")
    .max(100, "Příjmení může mít nejvýše 100 znaků."),
  email: z
    .string()
    .trim()
    .min(1, "Vyplňte e-mail.")
    .max(320, "E-mail může mít nejvýše 320 znaků.")
    .email("Zadejte platný e-mail."),
  phone: z
    .string()
    .trim()
    .min(1, "Vyplňte telefon.")
    .refine((value) => toE164(value) !== null, PHONE_FIELD_MESSAGE),
  termIds: z.array(z.string()).min(1, "Vyberte alespoň jeden termín."),
  /** Voluntary; null is "not answered". */
  gender: genderSchema.nullable(),
  /** Own words for "Jiná odpověď"; sent only beside it. */
  genderOther: genderOtherSchema,
  needs: newRegistrationNeedsSchema,
  /** The chosen option by question of the organizer; null is no answer. */
  answers: z.record(z.string(), z.string().nullable()),
  /** Read-confirmation of the participation terms; never persisted. */
  conditionsConfirmed: z.boolean(),
})

export type RegistrationFormValues = z.infer<typeof baseSchema>

/** The values without the confirmation, which is never carried over or kept as a draft. */
export type RegistrationDraftValues = Omit<RegistrationFormValues, "conditionsConfirmed">

// Confirmation is required only when the event has participation terms; an
// answer only to a required question.
export const createRegistrationSchema = (
  hasConditions: boolean,
  questions: FormQuestion[],
  isGenderRequired: boolean,
) =>
  (hasConditions
    ? baseSchema.extend({
        conditionsConfirmed: z.boolean().refine((isConfirmed) => isConfirmed, CONDITIONS_MESSAGE),
      })
    : baseSchema
  ).superRefine((values, context) => {
    // Rooms are split by gender: an answer is needed, "Nechci uvést" counts.
    if (isGenderRequired && values.gender === null) {
      context.addIssue({ code: "custom", path: ["gender"], message: GENDER_REQUIRED })
    }
    for (const question of questions) {
      // An option the organizer removed since (a stored draft) is no answer.
      const optionId = values.answers[question.id]
      if (question.isRequired && !question.options.some((option) => option.id === optionId)) {
        context.addIssue({
          code: "custom",
          path: ["answers", question.id],
          message: "Vyberte odpověď.",
        })
      }
    }
  })

export const EMPTY_REGISTRATION: RegistrationFormValues = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  termIds: [],
  gender: null,
  genderOther: null,
  needs: NO_NEEDS,
  answers: {},
  conditionsConfirmed: false,
}
