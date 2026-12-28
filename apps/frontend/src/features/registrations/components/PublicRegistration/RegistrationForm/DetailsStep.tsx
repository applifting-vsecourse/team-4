import { useFormContext } from "react-hook-form"

import { FormField } from "@/components/ui/form"

import type { FormQuestion } from "@/features/registrations/api/questionSchemas"
import {
  type RegistrationNeeds,
  type SelectableTerm,
} from "@/features/registrations/api/registrationSchemas"
import { StepPart } from "@/features/registrations/components/PublicRegistration/RegistrationForm/StepPart"
import { SubmitErrorAlert } from "@/features/registrations/components/PublicRegistration/RegistrationForm/SubmitErrorAlert"
import { QuestionAnswersFields } from "@/features/registrations/components/QuestionAnswersFields"
import { RegistrationNeedsFields } from "@/features/registrations/components/RegistrationNeedsFields/RegistrationNeedsFields"
import { type RegistrationSubmitError } from "@/features/registrations/lib/registrationErrors"
import { type RegistrationFormValues } from "@/features/registrations/lib/registrationFormSchema"
import { hasAdjacentTerms } from "@/features/registrations/lib/registrationNeeds"

type DetailsStepProps = {
  questions: FormQuestion[]
  selected: SelectableTerm[]
  submitError: RegistrationSubmitError | null
  hasConditions: boolean
}

/** The organizer's questions and the optional transport, diet and health data. */
export function DetailsStep({ questions, selected, submitError, hasConditions }: DetailsStepProps) {
  const { control } = useFormContext<RegistrationFormValues>()
  return (
    <>
      {submitError?.kind === "questions" ? (
        <SubmitErrorAlert
          error={submitError}
          hasConditionsField={hasConditions}
        />
      ) : null}
      {questions.length > 0 ? (
        <StepPart title="Otázky k účasti">
          <FormField
            control={control}
            name="answers"
            // The field's own state: it renders again when the step's check sets an error.
            render={({ field, fieldState }) => (
              <QuestionAnswersFields
                idPrefix="registration-answer"
                questions={questions}
                value={field.value}
                onChange={field.onChange}
                errors={Object.fromEntries(
                  questions.map((question) => [
                    question.id,
                    (fieldState.error as Record<string, { message?: string }> | undefined)?.[
                      question.id
                    ]?.message,
                  ]),
                )}
              />
            )}
          />
        </StepPart>
      ) : null}
      <FormField
        control={control}
        name="needs"
        render={({ field, fieldState }) => {
          const errors = fieldState.error as
            Partial<Record<keyof RegistrationNeeds, { message?: string }>> | undefined
          return (
            <RegistrationNeedsFields
              defaultValue={field.value}
              onChange={field.onChange}
              hasAdjacentTerms={hasAdjacentTerms(selected)}
              errors={{
                transportThere: errors?.transportThere?.message,
                transportThereNote: errors?.transportThereNote?.message,
                transportBack: errors?.transportBack?.message,
                transportBackNote: errors?.transportBackNote?.message,
                diet: errors?.diet?.message,
                dietNote: errors?.dietNote?.message,
                health: errors?.health?.message,
              }}
            />
          )
        }}
      />
    </>
  )
}
