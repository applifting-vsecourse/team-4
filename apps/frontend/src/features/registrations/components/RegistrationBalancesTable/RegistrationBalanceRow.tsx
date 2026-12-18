import { SECTIONS } from "@/app/routes"
import { Money } from "@/components/Money"
import { PaymentStateBadge } from "@/components/PaymentStateBadge"
import { RegistrationCell } from "@/components/RegistrationCell"
import { RegistrationNameCell } from "@/components/RegistrationNameCell"
import { TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

import type { RegistrationBalance } from "@/features/registrations/api/eventRegistrationSchemas"

type RegistrationBalanceRowProps = {
  organizationId: string
  eventId: string
  balance: RegistrationBalance
}

// One registration's balance; every cell opens the payments of its detail.
export function RegistrationBalanceRow({
  organizationId,
  eventId,
  balance: { registration, ...balance },
}: RegistrationBalanceRowProps) {
  const link = {
    organizationId,
    eventId,
    registrationId: registration.id,
    section: SECTIONS.registrationPayments,
  }
  return (
    <TableRow>
      <RegistrationNameCell
        link={link}
        firstName={registration.firstName}
        lastName={registration.lastName}
      />
      <RegistrationCell link={link}>
        <span className="font-mono tabular-nums">{registration.variableSymbol ?? "—"}</span>
      </RegistrationCell>
      <RegistrationCell link={link}>
        <PaymentStateBadge state={balance.paymentState} />
      </RegistrationCell>
      <RegistrationCell
        link={link}
        isNumeric
      >
        <Money minor={balance.amountDueMinor} />
      </RegistrationCell>
      <RegistrationCell
        link={link}
        isNumeric
      >
        <Money minor={balance.paidMinor} />
      </RegistrationCell>
      <RegistrationCell
        link={link}
        isNumeric
      >
        <span
          className={cn(
            balance.balanceMinor < 0 && "text-warning",
            balance.balanceMinor === 0 && "text-muted-foreground",
          )}
        >
          {balance.balanceMinor < 0 ? "Přeplatek " : null}
          <Money
            minor={Math.abs(balance.balanceMinor)}
            isEmphasised
            emphasisWeight="semibold"
          />
        </span>
      </RegistrationCell>
    </TableRow>
  )
}
