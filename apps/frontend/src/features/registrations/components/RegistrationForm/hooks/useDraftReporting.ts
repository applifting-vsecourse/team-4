import { useEffect } from "react"
import { type UseFormReturn } from "react-hook-form"

import {
  type RegistrationDraftValues,
  type RegistrationFormValues,
} from "@/features/registrations/components/RegistrationForm/lib/registrationFormSchema"

/**
 * Reports every change of the typed values, e.g. to keep them as a draft. Only a change is
 * reported, not the opened form: prefilled values that were never touched are no draft.
 */
export function useDraftReporting(
  form: UseFormReturn<RegistrationFormValues>,
  onValuesChange: ((values: RegistrationDraftValues) => void) | undefined,
) {
  useEffect(() => {
    if (!onValuesChange) return
    const subscription = form.watch((typed) => {
      onValuesChange({
        firstName: typed.firstName ?? "",
        lastName: typed.lastName ?? "",
        email: typed.email ?? "",
        phone: typed.phone ?? "",
        termIds: (typed.termIds ?? []).filter((id): id is string => typeof id === "string"),
        gender: typed.gender ?? null,
        genderOther: typed.genderOther ?? null,
        // Complete, unlike the watched copy, which types every part as optional.
        needs: form.getValues("needs"),
        answers: form.getValues("answers"),
      })
    })
    return () => subscription.unsubscribe()
  }, [form, onValuesChange])
}
