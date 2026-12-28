import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

import { DatePickerDemo } from "@/features/design-system/components/ControlsSection/DatePickerDemo"
import { ShowcaseItem } from "@/features/design-system/components/ShowcaseItem"
import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

const LONG_TEXT =
  "Letní dobrodružný tábor pro dospělé s velmi dlouhým názvem, který se nevejde na jeden řádek"

export function FormControlsShowcase() {
  return (
    <ShowcaseSection
      id="inputs"
      title="Formulářové prvky"
      description="Tabulátorem projděte prvky a zkontrolujte viditelné zaměření."
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <ShowcaseItem label="Input">
          <Field>
            <FieldLabel htmlFor="ds-input">Název akce</FieldLabel>
            <Input
              id="ds-input"
              placeholder="Letní tábor 2027"
            />
          </Field>
        </ShowcaseItem>
        <ShowcaseItem label="Input · disabled">
          <Field>
            <FieldLabel htmlFor="ds-input-disabled">Variabilní symbol</FieldLabel>
            <Input
              id="ds-input-disabled"
              value="2027000142"
              disabled
              readOnly
            />
          </Field>
        </ShowcaseItem>
        <ShowcaseItem label="Input · aria-invalid">
          <Field data-invalid="true">
            <FieldLabel htmlFor="ds-input-invalid">E-mail</FieldLabel>
            <Input
              id="ds-input-invalid"
              defaultValue="jana.novakova@"
              aria-invalid
              aria-describedby="ds-input-invalid-msg"
            />
            <FieldError id="ds-input-invalid-msg">Zadejte platný e-mail</FieldError>
          </Field>
        </ShowcaseItem>
        <ShowcaseItem label="FieldSet · kompaktní">
          <FieldSet spacing="compact">
            <FieldLegend variant="label">
              Možnosti odpovědi <span className="text-xs text-muted-foreground">2–10 možností</span>
            </FieldLegend>
            <div className="space-y-2">
              <Field>
                <FieldLabel htmlFor="ds-compact-option-1">Možnost 1</FieldLabel>
                <Input
                  id="ds-compact-option-1"
                  placeholder="Např. Začátečník"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ds-compact-option-2">Možnost 2</FieldLabel>
                <Input
                  id="ds-compact-option-2"
                  placeholder="Např. Pokročilý"
                />
              </Field>
            </div>
          </FieldSet>
        </ShowcaseItem>
        <ShowcaseItem label="Input · dlouhý text">
          <Field>
            <FieldLabel htmlFor="ds-input-long">Název</FieldLabel>
            <Input
              id="ds-input-long"
              defaultValue={LONG_TEXT}
            />
          </Field>
        </ShowcaseItem>
        <ShowcaseItem label="InputGroup">
          <Field>
            <FieldLabel htmlFor="ds-input-group">Cena</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="ds-input-group"
                inputMode="numeric"
                defaultValue="4 500"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>Kč</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </ShowcaseItem>
        <ShowcaseItem label="Select">
          <Field>
            <FieldLabel htmlFor="ds-select">Organizace</FieldLabel>
            <Select>
              <SelectTrigger
                id="ds-select"
                className="w-full"
              >
                <SelectValue placeholder="Vyberte organizaci" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a">Skautské středisko Javor</SelectItem>
                <SelectItem value="b">{LONG_TEXT}</SelectItem>
                <SelectItem
                  value="c"
                  disabled
                >
                  Archivovaná organizace
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </ShowcaseItem>
        <ShowcaseItem label="Textarea">
          <Field>
            <FieldLabel htmlFor="ds-textarea">Poznámka</FieldLabel>
            <Textarea
              id="ds-textarea"
              placeholder="Alergie, strava, …"
            />
          </Field>
        </ShowcaseItem>
        <ShowcaseItem label="Checkbox">
          <div className="space-y-2">
            <Field orientation="horizontal">
              <Checkbox
                id="ds-checkbox"
                defaultChecked
              />
              <FieldLabel htmlFor="ds-checkbox">Zobrazit náhradníky</FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <Checkbox
                id="ds-checkbox-disabled"
                disabled
              />
              <FieldLabel htmlFor="ds-checkbox-disabled">Zakázané</FieldLabel>
            </Field>
          </div>
        </ShowcaseItem>
        <ShowcaseItem label="RadioGroup">
          <RadioGroup
            defaultValue="transfer"
            aria-label="Způsob platby"
          >
            <Field orientation="horizontal">
              <RadioGroupItem
                id="ds-radio-transfer"
                value="transfer"
              />
              <FieldLabel htmlFor="ds-radio-transfer">Bankovní převod</FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <RadioGroupItem
                id="ds-radio-cash"
                value="cash"
              />
              <FieldLabel htmlFor="ds-radio-cash">Hotově na místě</FieldLabel>
            </Field>
          </RadioGroup>
        </ShowcaseItem>
        <ShowcaseItem label="Switch">
          <div className="space-y-2">
            <Field orientation="horizontal">
              <Switch
                id="ds-switch"
                defaultChecked
              />
              <FieldLabel htmlFor="ds-switch">Přihlášky otevřené</FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <Switch
                id="ds-switch-disabled"
                disabled
              />
              <FieldLabel htmlFor="ds-switch-disabled">Zakázané</FieldLabel>
            </Field>
          </div>
        </ShowcaseItem>
        <ShowcaseItem label="DatePicker">
          <DatePickerDemo />
        </ShowcaseItem>
      </div>
    </ShowcaseSection>
  )
}
