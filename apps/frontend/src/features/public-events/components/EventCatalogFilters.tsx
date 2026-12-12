import { useRef, useState } from "react"
import { IconChevronDown, IconSearch, IconX } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { DatePicker } from "@/components/ui/date-picker"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

import type { CatalogFilter } from "@/features/public-events/api/publicEventSchemas"
import { useDebouncedText } from "@/features/public-events/hooks/useDebouncedText"
import { isCatalogFiltered } from "@/features/public-events/lib/catalogFilter"

type EventCatalogFiltersProps = {
  filter: CatalogFilter
  /** Only the changed values; the others stay as the latest request left them. */
  onChange: (patch: Partial<CatalogFilter>) => void
  onClear: () => void
  /** Changes whenever the owner resets all filters, which drops text typed but not yet sent. */
  resetToken: number
}

function countActiveFilters(filter: CatalogFilter) {
  return (
    Number(Boolean(filter.place?.trim())) +
    Number(filter.from !== undefined || filter.to !== undefined) +
    Number(filter.open === true)
  )
}

export function EventCatalogFilters({
  filter,
  onChange,
  onClear,
  resetToken,
}: EventCatalogFiltersProps) {
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const activeFilterCount = countActiveFilters(filter)
  const searchField = useDebouncedText(filter.q, (q) => onChange({ q }), { resetToken })
  const placeField = useDebouncedText(filter.place, (next) => onChange({ place: next }), {
    resetToken,
  })

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <form
        role="search"
        aria-label="Hledání akcí"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field className="flex-1">
            <FieldLabel htmlFor="catalog-search">Hledat akci</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <IconSearch aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                ref={searchInputRef}
                id="catalog-search"
                type="text"
                role="searchbox"
                value={searchField.text}
                placeholder="Název akce nebo organizátor"
                onChange={(event) => searchField.setText(event.currentTarget.value)}
              />
              {searchField.text ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    aria-label="Vymazat hledání"
                    title="Vymazat hledání"
                    size="icon-sm"
                    onClick={() => {
                      searchField.clear()
                      searchInputRef.current?.focus()
                    }}
                  >
                    <IconX aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
          </Field>
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="outline"
              aria-label={`Filtry (${activeFilterCount})`}
              className="group w-fit"
            >
              Filtry ({activeFilterCount})
              <IconChevronDown
                aria-hidden="true"
                className="group-data-[state=open]:rotate-180 motion-safe:transition-transform motion-safe:duration-200"
              />
            </Button>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <div className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field>
              <FieldLabel htmlFor="catalog-from">Termín od</FieldLabel>
              <DatePicker
                id="catalog-from"
                value={filter.from ?? ""}
                onChange={(from) => onChange({ from: from || undefined })}
                placeholder="Libovolný"
                disabledAfter={filter.to}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="catalog-to">Termín do</FieldLabel>
              <DatePicker
                id="catalog-to"
                value={filter.to ?? ""}
                onChange={(to) => onChange({ to: to || undefined })}
                placeholder="Libovolný"
                disabledBefore={filter.from}
              />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="catalog-place">Místo</FieldLabel>
              <Input
                id="catalog-place"
                placeholder="např. Podlesí"
                value={placeField.text}
                onChange={(event) => placeField.setText(event.currentTarget.value)}
              />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-4">
              <div className="flex items-center gap-2">
                <Switch
                  id="catalog-open"
                  checked={filter.open ?? false}
                  onCheckedChange={(isChecked) => onChange({ open: isChecked ? true : undefined })}
                />
                <Label htmlFor="catalog-open">Pouze akce s otevřeným přihlašováním</Label>
              </div>
              {isCatalogFiltered(filter) ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onClear}
                >
                  <IconX />
                  Zrušit filtry
                </Button>
              ) : null}
            </div>
          </div>
        </CollapsibleContent>
      </form>
    </Collapsible>
  )
}
