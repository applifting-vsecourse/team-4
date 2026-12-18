import { useRef } from "react"
import { IconSearch, IconX } from "@tabler/icons-react"

import { PAYMENT_FILTER_OPTIONS } from "@/components/PaymentStateBadge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { PARTICIPATION_LABELS } from "@/lib/participation"

import { type RegistrationFilter } from "@/features/registrations/api/eventRegistrationSchemas"
import { activeParticipationStatusSchema } from "@/features/registrations/api/registrationSchemas"
import { Facet } from "@/features/registrations/components/RegistrationsSection/Facet"

type RegistrationFiltersProps = {
  /** Terms of this event only. */
  terms: { id: string; label: string }[]
  filter: RegistrationFilter
  onChange: (filter: RegistrationFilter) => void
}

// The filters of the registrations list as a card beside the table (G): one
// value per dimension, as before, so a facet is a radio group.
export function RegistrationFilters({ terms, filter, onChange }: RegistrationFiltersProps) {
  const searchInputRef = useRef<HTMLInputElement>(null)
  const isFiltered = Boolean(filter.termId ?? filter.status ?? filter.payment ?? filter.q?.trim())
  const set = (key: keyof RegistrationFilter, value: string | undefined) =>
    onChange({ ...filter, [key]: value })

  return (
    <Card>
      <CardContent>
        <search
          aria-label="Filtry přihlášek"
          className="grid gap-6 @2xl/registrations:grid-cols-2 @4xl/registrations:grid-cols-4 @5xl/registrations:grid-cols-1"
        >
          <Field>
            <FieldLabel htmlFor="filter-search">Hledat účastníka</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <IconSearch aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                ref={searchInputRef}
                id="filter-search"
                type="text"
                role="searchbox"
                value={filter.q ?? ""}
                placeholder="Jméno nebo e-mail"
                onChange={(event) =>
                  onChange({
                    ...filter,
                    q: event.currentTarget.value.trim() ? event.currentTarget.value : undefined,
                  })
                }
              />
              {filter.q ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    aria-label="Vymazat hledání"
                    title="Vymazat hledání"
                    size="icon-sm"
                    onClick={() => {
                      onChange({ ...filter, q: undefined })
                      searchInputRef.current?.focus()
                    }}
                  >
                    <IconX aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
          </Field>
          <Facet
            legend="Stav účasti"
            value={filter.status}
            onValueChange={(value) => set("status", value)}
            options={activeParticipationStatusSchema.options.map((status) => ({
              value: status,
              label: PARTICIPATION_LABELS[status],
            }))}
          />
          <Facet
            legend="Platba"
            value={filter.payment}
            onValueChange={(value) => set("payment", value)}
            allLabel="Všechny"
            options={PAYMENT_FILTER_OPTIONS.map(({ value, label }) => ({ value, label }))}
          />
          <Facet
            legend="Termín"
            value={filter.termId}
            onValueChange={(value) => set("termId", value)}
            options={terms.map((term) => ({ value: term.id, label: term.label }))}
          />
          {isFiltered ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => onChange({})}
            >
              <IconX aria-hidden />
              Zrušit filtry
            </Button>
          ) : null}
        </search>
      </CardContent>
    </Card>
  )
}
