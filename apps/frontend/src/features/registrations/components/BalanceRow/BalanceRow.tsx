import { DefinitionRow } from "@/components/DefinitionRow"

import {
  BalanceAmount,
  type BalanceAmountProps,
} from "@/features/registrations/components/BalanceAmount"

// „Zbývá zaplatit“ as the emphasised total of a payment overview.
export function BalanceRow(props: BalanceAmountProps) {
  return (
    <DefinitionRow
      label="Zbývá zaplatit"
      isEmphasised
    >
      <BalanceAmount {...props} />
    </DefinitionRow>
  )
}
