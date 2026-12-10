import { useFormContext, useWatch } from "react-hook-form"

import { DefinitionList, DefinitionRow } from "@/components/DefinitionList"
import { formatCalendarRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { formatPhone, toE164 } from "@/lib/phone"

import type { FormQuestion } from "@/features/registrations/api/questionSchemas"
import { type SelectableTerm } from "@/features/registrations/api/registrationSchemas"
import { QuestionAnswersList } from "@/features/registrations/components/QuestionAnswersList"
import { type RegistrationFormValues } from "@/features/registrations/components/RegistrationForm/lib/registrationFormSchema"
import {
  QUESTIONS_STEP,
  STEPS,
} from "@/features/registrations/components/RegistrationForm/lib/registrationSteps"
import {
  answeredQuestions,
  fullNameOf,
} from "@/features/registrations/components/RegistrationForm/lib/registrationSummary"
import { ParticipationConditionsField } from "@/features/registrations/components/RegistrationForm/ParticipationConditionsField"
import { PaymentNote } from "@/features/registrations/components/RegistrationForm/PaymentNote"
import { SubmitErrorAlert } from "@/features/registrations/components/RegistrationForm/SubmitErrorAlert"
import { SummaryPart } from "@/features/registrations/components/RegistrationForm/SummaryPart"
import { RegistrationNeedsList } from "@/features/registrations/components/RegistrationNeedsSummary"
import { genderText } from "@/features/registrations/lib/gender"
import { type RegistrationSubmitError } from "@/features/registrations/lib/registrationErrors"

type SummaryStepProps = {
  selected: SelectableTerm[]
  questions: FormQuestion[]
  isGenderRequired: boolean
  /** Participation terms of the event; blank means nothing to confirm. */
  conditions: string
  submitError: RegistrationSubmitError | null
  onEdit: (step: number) => void
}

/** Every value of the earlier steps, the confirmation of the terms and the submit's error. */
export function SummaryStep({
  selected,
  questions,
  isGenderRequired,
  conditions,
  submitError,
  onEdit,
}: SummaryStepProps) {
  const { control, getValues } = useFormContext<RegistrationFormValues>()
  const values = useWatch({ control })
  const hasConditions = conditions.trim() !== ""
  const answered = answeredQuestions(questions, values.answers)
  const phone = toE164(values.phone ?? "")

  return (
    <>
      <SummaryPart
        title={STEPS[0]!.title}
        onChange={() => onEdit(0)}
      >
        <ul>
          {selected.map((term) => (
            <li
              key={term.id}
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0"
            >
              <span className="min-w-0">
                <span className="block font-semibold wrap-break-word">{term.label}</span>
                <span className="block text-sm text-muted-foreground">
                  {formatCalendarRange(term.startDate, term.endDate)}
                </span>
              </span>
              <span className="font-mono tabular-nums">{formatCzk(term.priceMinor)}</span>
            </li>
          ))}
        </ul>
        <PaymentNote />
      </SummaryPart>
      <SummaryPart
        title={STEPS[1]!.title}
        onChange={() => onEdit(1)}
      >
        <DefinitionList layout="grid">
          <DefinitionRow label="Jméno a příjmení">{fullNameOf(values)}</DefinitionRow>
          <DefinitionRow label="E-mail">{values.email}</DefinitionRow>
          <DefinitionRow label="Telefon">{phone ? formatPhone(phone) : values.phone}</DefinitionRow>
          {isGenderRequired ? (
            <DefinitionRow label="Pohlaví pro ubytování">
              {genderText(values.gender ?? null)}
              {values.gender === "other" && values.genderOther ? `: ${values.genderOther}` : null}
            </DefinitionRow>
          ) : null}
        </DefinitionList>
      </SummaryPart>
      <SummaryPart
        title={STEPS[QUESTIONS_STEP]!.title}
        onChange={() => onEdit(QUESTIONS_STEP)}
      >
        {answered.length > 0 ? (
          <QuestionAnswersList
            answers={answered}
            layout="grid"
          />
        ) : null}
        <RegistrationNeedsList
          values={getValues("needs")}
          layout="grid"
          isHealthFolded
        />
      </SummaryPart>
      {hasConditions ? (
        <ParticipationConditionsField
          control={control}
          conditions={conditions}
        />
      ) : null}
      {/* Changed questions are explained at the answers, where the form moves next;
          showing them here too would flash before the move. */}
      {submitError && submitError.kind !== "questions" ? (
        <SubmitErrorAlert
          error={submitError}
          hasConditionsField={hasConditions}
        />
      ) : null}
    </>
  )
}
