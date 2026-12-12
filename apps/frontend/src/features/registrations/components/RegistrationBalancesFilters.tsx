import { IconX } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import {
  BALANCE_FILTER_LABELS,
  BALANCE_FILTERS,
  type BalanceFilter,
} from "@/features/registrations/lib/registrationBalances"

type RegistrationBalancesFiltersProps = {
  query: string
  status: BalanceFilter
  isFiltered: boolean
  onQueryChange: (value: string) => void
  onStatusChange: (value: BalanceFilter) => void
  onClear: () => void
}

export function RegistrationBalancesFilters({
  query,
  status,
  isFiltered,
  onQueryChange,
  onStatusChange,
  onClear,
}: RegistrationBalancesFiltersProps) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Field className="min-w-64 flex-1 sm:max-w-sm">
        <FieldLabel htmlFor="payment-registration-search">Hledat účastníka</FieldLabel>
        <Input
          id="payment-registration-search"
          role="searchbox"
          value={query}
          placeholder="Jméno nebo variabilní symbol"
          onChange={(event) => onQueryChange(event.currentTarget.value)}
        />
      </Field>
      <Field className="w-full sm:w-auto">
        <FieldLabel htmlFor="payment-registration-status">Stav platby</FieldLabel>
        <Select
          value={status}
          onValueChange={(value) => onStatusChange(value as BalanceFilter)}
        >
          <SelectTrigger
            id="payment-registration-status"
            className="min-w-52"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BALANCE_FILTERS.map((key) => (
              <SelectItem
                key={key}
                value={key}
              >
                {BALANCE_FILTER_LABELS[key]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {isFiltered ? (
        <Button
          variant="outline"
          onClick={onClear}
        >
          <IconX aria-hidden />
          Zrušit filtr
        </Button>
      ) : null}
    </div>
  )
}
