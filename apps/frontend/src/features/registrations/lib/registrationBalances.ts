import { PAYMENT_FILTER_OPTIONS } from "@/components/PaymentStateBadge"
import { type SortDirection } from "@/components/SortableTableHead"

import type {
  PaymentFilter,
  RegistrationBalance,
  RegistrationSummary,
} from "@/features/registrations/api/eventRegistrationSchemas"

/**
 * One balance per listed registration: the payment overview's where it has one,
 * else the registration's own amounts. Without the list, the overview alone.
 */
export function mergeEventBalances(
  balances: RegistrationBalance[],
  listed: RegistrationSummary[],
): RegistrationBalance[] {
  if (listed.length === 0) return balances
  return listed.map(
    (registration) =>
      balances.find((balance) => balance.registration.id === registration.id) ?? {
        registration: {
          id: registration.id,
          firstName: registration.firstName,
          lastName: registration.lastName,
          variableSymbol: null,
        },
        amountDueMinor: registration.amountDueMinor,
        paidMinor: registration.paidMinor,
        refundedMinor: registration.refundedMinor,
        balanceMinor: registration.balanceMinor,
        paymentState: registration.paymentState,
      },
  )
}

export type BalanceFilter = "all" | PaymentFilter
export type BalanceSort =
  "participant" | "variableSymbol" | "paymentState" | "amountDue" | "paid" | "balance"

const [OWING_FILTER, PAID_FILTER, OVERPAID_FILTER, NONE_FILTER] = PAYMENT_FILTER_OPTIONS

export const BALANCE_FILTER_LABELS: Record<BalanceFilter, string> = {
  all: "Všechny",
  none: NONE_FILTER.label,
  owing: OWING_FILTER.label,
  paid: PAID_FILTER.label,
  overpaid: OVERPAID_FILTER.label,
}

export const BALANCE_FILTERS = [
  "all",
  ...PAYMENT_FILTER_OPTIONS.map(({ value }) => value),
] as BalanceFilter[]

const PAYMENT_STATE_LABELS: Record<RegistrationBalance["paymentState"], string> = {
  none: NONE_FILTER.label,
  unpaid: OWING_FILTER.label,
  partial: OWING_FILTER.label,
  paid: PAID_FILTER.label,
  overpaid: OVERPAID_FILTER.label,
}

function compareBalances(a: RegistrationBalance, b: RegistrationBalance, sort: BalanceSort) {
  switch (sort) {
    case "variableSymbol":
      return (a.registration.variableSymbol ?? "").localeCompare(
        b.registration.variableSymbol ?? "",
        "cs",
      )
    case "paymentState":
      return PAYMENT_STATE_LABELS[a.paymentState].localeCompare(
        PAYMENT_STATE_LABELS[b.paymentState],
        "cs",
      )
    case "amountDue":
      return a.amountDueMinor - b.amountDueMinor
    case "paid":
      return a.paidMinor - b.paidMinor
    case "balance":
      return a.balanceMinor - b.balanceMinor
    case "participant":
      return (
        a.registration.lastName.localeCompare(b.registration.lastName, "cs") ||
        a.registration.firstName.localeCompare(b.registration.firstName, "cs")
      )
  }
}

/** The balances the search and the payment state let through, in the chosen order. */
export function selectBalances(
  balances: RegistrationBalance[],
  {
    query,
    status,
    sort,
    direction,
  }: {
    query: string
    status: BalanceFilter
    sort: BalanceSort
    direction: SortDirection
  },
) {
  const normalizedQuery = query.trim().toLocaleLowerCase("cs")
  const rows = balances
    .filter(({ registration, paymentState, balanceMinor }) => {
      const doesMatchQuery =
        !normalizedQuery ||
        `${registration.firstName} ${registration.lastName} ${registration.variableSymbol ?? ""}`
          .toLocaleLowerCase("cs")
          .includes(normalizedQuery)
      const doesMatchStatus =
        status === "all" || (status === "owing" ? balanceMinor > 0 : paymentState === status)
      return doesMatchQuery && doesMatchStatus
    })
    .sort((a, b) => {
      const comparison = compareBalances(a, b, sort)
      return direction === "asc" ? comparison : -comparison
    })
  return { rows, isFiltered: Boolean(normalizedQuery || status !== "all") }
}
