import { useState } from "react"

import { SECTIONS } from "@/app/routes"
import { PhoneField } from "@/components/PhoneField"
import { RequiredMark } from "@/components/RequiredMark"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldError, FieldGroup, FieldLabel, FieldTitle } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

import { type GenderAnswer } from "@/features/registrations/api/registrationSchemas"
import { GenderField } from "@/features/registrations/components/GenderField"
import { type ContactValues } from "@/features/registrations/components/RegistrationEditor/RegistrationChangeForm"
import { CHANGE_PART_CLASS } from "@/features/registrations/lib/changeForm"
import { type ContactErrors } from "@/features/registrations/lib/changeProposal"

type ChangeContactCardProps = {
  contact: ContactValues
  errors: ContactErrors
  onContactChange?: (field: "firstName" | "lastName" | "phone", value: string) => void
  onGenderChange?: (answer: GenderAnswer) => void
  isGenderRequired: boolean
  genderError?: string
}

// Name, phone and gender; the sign-in e-mail is shown but cannot change.
export function ChangeContactCard({
  contact,
  errors,
  onContactChange,
  onGenderChange,
  isGenderRequired,
  genderError,
}: ChangeContactCardProps) {
  const [phone, setPhone] = useState(contact.phone)
  const [gender, setGender] = useState<GenderAnswer>({
    gender: contact.gender,
    genderOther: contact.genderOther,
  })

  return (
    <Card
      id={SECTIONS.changeContact}
      className={CHANGE_PART_CLASS}
    >
      <CardHeader>
        <CardTitle>Osobní údaje</CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={errors.firstName ? true : undefined}>
              <FieldLabel htmlFor="change-first-name">
                Jméno <RequiredMark />
              </FieldLabel>
              <Input
                id="change-first-name"
                autoComplete="given-name"
                placeholder="Jan"
                defaultValue={contact.firstName}
                aria-required
                aria-invalid={errors.firstName ? true : undefined}
                aria-describedby={errors.firstName ? "change-first-name-error" : undefined}
                onChange={(event) => onContactChange?.("firstName", event.target.value)}
              />
              <FieldError id="change-first-name-error">{errors.firstName}</FieldError>
            </Field>
            <Field data-invalid={errors.lastName ? true : undefined}>
              <FieldLabel htmlFor="change-last-name">
                Příjmení <RequiredMark />
              </FieldLabel>
              <Input
                id="change-last-name"
                autoComplete="family-name"
                placeholder="Novák"
                defaultValue={contact.lastName}
                aria-required
                aria-invalid={errors.lastName ? true : undefined}
                aria-describedby={errors.lastName ? "change-last-name-error" : undefined}
                onChange={(event) => onContactChange?.("lastName", event.target.value)}
              />
              <FieldError id="change-last-name-error">{errors.lastName}</FieldError>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldTitle className="h-6 items-center">E-mail přihlášení</FieldTitle>
              <p className="min-h-9 cursor-not-allowed rounded-md bg-muted px-3 py-2 text-sm break-all">
                {contact.email}
              </p>
            </Field>
            <Field data-invalid={errors.phone ? true : undefined}>
              <FieldLabel
                htmlFor="change-phone"
                className="h-6 items-center"
              >
                Telefon <RequiredMark />
              </FieldLabel>
              <PhoneField
                id="change-phone"
                value={phone}
                aria-invalid={errors.phone ? true : undefined}
                aria-describedby={errors.phone ? "change-phone-error" : undefined}
                onChange={(value) => {
                  setPhone(value)
                  onContactChange?.("phone", value)
                }}
              />
              <FieldError id="change-phone-error">{errors.phone}</FieldError>
            </Field>
          </div>
          <GenderField
            id="change-gender"
            isRequired={isGenderRequired}
            error={genderError}
            value={gender}
            onChange={(next) => {
              setGender(next)
              onGenderChange?.(next)
            }}
          />
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
