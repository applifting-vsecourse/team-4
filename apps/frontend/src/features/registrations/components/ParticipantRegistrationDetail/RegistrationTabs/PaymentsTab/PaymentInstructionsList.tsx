import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { formatPragueDate } from "@/lib/date"

import { type ParticipantRegistration } from "@/features/registrations/api/participantRegistrationSchemas"
import { CopyPaymentValue } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/PaymentsTab/CopyPaymentValue"
import { formatBankAccount } from "@/features/registrations/lib/bankAccount"

type PaymentInstructions = NonNullable<ParticipantRegistration["paymentInstructions"]>

/** The account and the variable symbol to pay to, each with a copy button. */
export function PaymentInstructionsList({ instructions }: { instructions: PaymentInstructions }) {
  const account = formatBankAccount(instructions.account)
  return (
    <DefinitionList
      layout="stacked"
      className="col-span-1 grid max-w-none grid-cols-1 space-y-0 gap-x-8 gap-y-3 lg:col-span-2 lg:grid-cols-2"
    >
      <DefinitionRow label="Číslo účtu">
        <div className="flex min-w-0 items-center gap-1">
          <span className="min-w-0 font-mono break-all tabular-nums">{account}</span>
          <CopyPaymentValue
            label="Číslo účtu"
            value={account}
            successMessage="Číslo účtu bylo zkopírováno."
          />
        </div>
      </DefinitionRow>
      <DefinitionRow label="Variabilní symbol">
        <div className="flex min-w-0 items-center gap-1">
          <span className="min-w-0 font-mono break-all tabular-nums">
            {instructions.variableSymbol}
          </span>
          <CopyPaymentValue
            label="Variabilní symbol"
            value={instructions.variableSymbol}
            successMessage="Variabilní symbol byl zkopírován."
          />
        </div>
      </DefinitionRow>
      <DefinitionRow label="Datum připomenutí platby">
        {formatPragueDate(instructions.reminderAt)}
      </DefinitionRow>
    </DefinitionList>
  )
}
