import { ROUTES } from "@/app/routes"
import { FormError } from "@/components/FormError"
import { Notice } from "@/components/Notice"
import { Button } from "@/components/ui/button"

import { type RegistrationSubmitError } from "@/features/registrations/lib/registrationErrors"

type SubmitErrorAlertProps = {
  error: RegistrationSubmitError
  hasConditionsField: boolean
}

/** A refused submit explained where no field explains it. */
export function SubmitErrorAlert({ error, hasConditionsField }: SubmitErrorAlertProps) {
  if (error.kind === "terms") return null
  // The terms were added after this form loaded, so it has no checkbox to
  // explain the refusal at: ask for a reload instead of failing silently.
  if (error.kind === "conditions") {
    return hasConditionsField ? null : (
      <FormError message="Akce má nově podmínky účasti. Načtěte stránku znovu, přečtěte si je a potvrďte. Vyplněné údaje zůstanou zachované." />
    )
  }
  if (error.kind === "already_registered") {
    return (
      <Notice
        tone="info"
        title="Přihláška s tímto e-mailem již existuje"
      >
        <p>
          Na tuto akci je s tímto e-mailem už přihláška uložená. Novou jsme nevytvořili a údaje té
          existující tady nezobrazujeme. Přihlášku uvidíte po ověření odkazem z e-mailu.
        </p>
        <Button
          variant="outline"
          size="sm"
          asChild
        >
          <a href={ROUTES.myRegistrations}>Vyžádat přihlašovací odkaz</a>
        </Button>
      </Notice>
    )
  }
  return error.kind === "unavailable" ? (
    <FormError
      title="Přihlašování není dostupné"
      message="Na tuto akci se teď nelze přihlásit. Přihláška nebyla uložena."
    />
  ) : (
    <FormError message={error.message} />
  )
}
