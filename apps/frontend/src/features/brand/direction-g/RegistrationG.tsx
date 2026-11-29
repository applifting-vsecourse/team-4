// Brand → Směr G → Přihláška (S5-T03-1, POC). Design only: every value comes from the shared data.
// The UX of E built from the UI of B: the form in four steps, done steps collapse into a summary
// with „Změnit“ and the rail shows where the user is; B's warm event panel with facts as pills,
// terms as selectable cards, numbered step heading and the sticky price bar, which also carries
// the step navigation.
import type { ReactNode } from "react"
import {
  IconArrowLeft,
  IconCalendar,
  IconCheck,
  IconMapPin,
  IconTent,
  IconUsers,
} from "@tabler/icons-react"

import { BrandMark } from "@/components/BrandMark"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

import { EVENT, FORM, STEPS, TERMS, type StepNumber } from "@/features/brand/data"
import { BrandGenderField, BrandPhoneField } from "@/features/brand/fields"

const DONE_SUMMARY: Record<1 | 2 | 3, string> = {
  1: `Turnus 1 · ${FORM.total}`,
  2: `${FORM.firstName} ${FORM.lastName} · ${FORM.email}`,
  3: "ZŠ Lipová · Lišky · společný autobus",
}

function TextField({ id, label, value }: { id: string; label: string; value?: string }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        defaultValue={value}
      />
    </Field>
  )
}

function SelectField({ id, label, options }: { id: string; label: string; options: string[] }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select>
        <SelectTrigger
          id={id}
          className="w-full"
        >
          <SelectValue placeholder="Vyberte" />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option}
              value={option}
            >
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

function ChoicePills({
  name,
  legend,
  options,
}: {
  name: string
  legend: string
  options: string[]
}) {
  return (
    <FieldSet>
      <FieldLegend variant="label">{legend}</FieldLegend>
      <RadioGroup className="flex flex-wrap">
        {options.map((option) => (
          <div
            key={option}
            className="rounded-full border px-3 py-2 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent"
          >
            <Field orientation="horizontal">
              <RadioGroupItem
                id={`${name}-${option}`}
                value={option}
              />
              <FieldLabel htmlFor={`${name}-${option}`}>{option}</FieldLabel>
            </Field>
          </div>
        ))}
      </RadioGroup>
    </FieldSet>
  )
}

function TermsStep() {
  return (
    <FieldSet>
      <FieldLegend className="sr-only">Termíny</FieldLegend>
      <div className="grid gap-3 sm:grid-cols-2">
        {TERMS.map((term, index) => (
          <div
            key={term.id}
            className={
              index === TERMS.length - 1
                ? "rounded-2xl border-2 border-border p-4 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent sm:col-span-2"
                : "rounded-2xl border-2 border-border p-4 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent"
            }
          >
            <Field orientation="horizontal">
              <FieldLabel
                htmlFor={`g-term-${term.id}`}
                className="min-w-0 flex-1"
              >
                <span className="block min-w-0 space-y-1">
                  <span className="block text-base font-semibold break-words">{term.label}</span>
                  <span className="block font-normal text-muted-foreground">{term.dates}</span>
                </span>
              </FieldLabel>
              <Checkbox
                id={`g-term-${term.id}`}
                defaultChecked={FORM.selectedTermIds.includes(term.id)}
              />
            </Field>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-lg font-semibold tabular-nums">{term.price}</span>
              <Badge variant={term.isFull ? "warning" : "secondary"}>
                {term.isFull ? "Jen náhradníci" : term.availability}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    </FieldSet>
  )
}

function ParticipantStep() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="g-first-name"
          label="Jméno"
          value={FORM.firstName}
        />
        <TextField
          id="g-last-name"
          label="Příjmení"
          value={FORM.lastName}
        />
        <TextField
          id="g-birth"
          label="Datum narození"
          value={FORM.birthDate}
        />
      </div>
      <BrandGenderField id="g-gender" />
      <div className="grid gap-4 border-t pt-5 sm:grid-cols-2">
        <TextField
          id="g-email"
          label="E-mail"
          value={FORM.email}
        />
        <BrandPhoneField id="g-phone" />
      </div>
    </div>
  )
}

function DetailsStep() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id="g-school"
          label="Škola"
          options={FORM.schools}
        />
        <SelectField
          id="g-transport"
          label="Doprava (nepovinné)"
          options={FORM.transport}
        />
      </div>
      <ChoicePills
        name="g-troop"
        legend="Oddíl"
        options={FORM.troops}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id="g-diet"
          label="Strava (nepovinné)"
          options={FORM.diets}
        />
        <Field>
          <FieldLabel htmlFor="g-health">Zdravotní omezení (nepovinné)</FieldLabel>
          <Textarea id="g-health" />
        </Field>
      </div>
    </div>
  )
}

function SummaryStep() {
  return (
    <div className="space-y-5">
      <dl className="divide-y rounded-2xl bg-muted px-4 text-sm">
        {([1, 2, 3] as const).map((step) => (
          <div
            key={step}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3"
          >
            <dt className="font-semibold">{STEPS[step - 1]}</dt>
            <dd className="min-w-0 break-words">{DONE_SUMMARY[step]}</dd>
          </div>
        ))}
      </dl>
      <FieldSet>
        <FieldLegend variant="label">Podmínky účasti</FieldLegend>
        <ul className="space-y-2 text-sm">
          {EVENT.conditions.map((condition) => (
            <li
              key={condition}
              className="rounded-xl bg-muted px-3 py-2"
            >
              {condition}
            </li>
          ))}
        </ul>
        <Field orientation="horizontal">
          <Checkbox id="g-conditions-check" />
          <FieldLabel htmlFor="g-conditions-check">
            Potvrzuji, že jsem si přečetl/a podmínky účasti
          </FieldLabel>
        </Field>
      </FieldSet>
    </div>
  )
}

const STEP_CONTENT: Record<StepNumber, () => ReactNode> = {
  1: TermsStep,
  2: ParticipantStep,
  3: DetailsStep,
  4: SummaryStep,
}

function StepRail({ step }: { step: StepNumber }) {
  return (
    <nav aria-label="Kroky přihlášky">
      <div className="space-y-2 sm:hidden">
        <p className="text-sm font-semibold">
          Krok {step} ze 4 · {STEPS[step - 1]}
        </p>
        <Progress
          value={step * 25}
          aria-label={`Krok ${step} ze 4`}
        />
      </div>
      <ol className="hidden grid-cols-4 gap-2 rounded-full bg-muted p-1.5 sm:grid">
        {STEPS.map((title, index) => {
          const number = index + 1
          const isDone = number < step
          const isCurrent = number === step
          return (
            <li
              key={title}
              aria-current={isCurrent ? "step" : undefined}
              className={
                isCurrent
                  ? "flex items-center gap-2 rounded-full bg-card px-2 py-1.5 text-sm font-semibold shadow-sm"
                  : isDone
                    ? "flex items-center gap-2 rounded-full px-2 py-1.5 text-sm"
                    : "flex items-center gap-2 rounded-full px-2 py-1.5 text-sm text-muted-foreground"
              }
            >
              <span
                aria-hidden
                className={
                  isCurrent
                    ? "flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
                    : isDone
                      ? "flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-primary"
                      : "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs"
                }
              >
                {isDone ? (
                  <IconCheck
                    className="size-4"
                    stroke={2.25}
                  />
                ) : (
                  number
                )}
              </span>
              <span className="min-w-0 leading-tight">
                {title}
                {isDone ? <span className="sr-only"> (hotovo)</span> : null}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export function RegistrationG({ step = 2 }: { step?: StepNumber }) {
  const Content = STEP_CONTENT[step]
  const doneSteps = ([1, 2, 3] as const).filter((done) => done < step)
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
        <BrandMark mark="monogram" />
        <Button
          variant="ghost"
          size="sm"
        >
          Přihlásit se
        </Button>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-4">
        <div>
          <Button
            variant="ghost"
            size="sm"
          >
            <IconArrowLeft aria-hidden />
            Zpět na detail akce
          </Button>

          <div className="mt-3 space-y-4 rounded-3xl bg-secondary p-5 text-secondary-foreground sm:p-8">
            <p className="flex items-center gap-2 text-sm font-medium">
              <IconTent
                aria-hidden
                className="size-5 shrink-0"
              />
              {EVENT.organization}
            </p>
            <h1 className="text-3xl text-foreground sm:text-4xl">{EVENT.name}</h1>
            <ul className="flex flex-wrap gap-2 text-sm text-foreground">
              <li className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1">
                <IconCalendar
                  aria-hidden
                  className="size-4 shrink-0"
                />
                {EVENT.dates}
              </li>
              <li className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1">
                <IconMapPin
                  aria-hidden
                  className="size-4 shrink-0"
                />
                Hlinsko
              </li>
              <li className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1">
                <IconUsers
                  aria-hidden
                  className="size-4 shrink-0"
                />
                {EVENT.age}
              </li>
            </ul>
          </div>
        </div>

        <StepRail step={step} />

        <form
          aria-label="Přihláška na akci"
          className="space-y-3"
        >
          {step < 4
            ? doneSteps.map((done) => (
                <div
                  key={done}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card py-2 pr-2 pl-4 text-sm shadow-sm"
                >
                  <p className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden
                      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-primary"
                    >
                      <IconCheck
                        className="size-4"
                        stroke={2.25}
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold">{STEPS[done - 1]}</span>
                      <span className="block break-words text-muted-foreground">
                        {DONE_SUMMARY[done]}
                      </span>
                    </span>
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                  >
                    Změnit
                  </Button>
                </div>
              ))
            : null}

          <Card>
            <CardContent>
              <section
                aria-labelledby="g-step-heading"
                className="space-y-5"
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground"
                  >
                    {step}
                  </span>
                  <h2
                    id="g-step-heading"
                    className="text-xl"
                  >
                    {STEPS[step - 1]}
                  </h2>
                </div>
                <Content />
              </section>
            </CardContent>
          </Card>

          <div className="sticky bottom-3 flex items-center justify-between gap-3 rounded-full bg-foreground py-2 pr-2 pl-5 text-background shadow-lg dark:bg-card dark:text-card-foreground">
            <p className="min-w-0 text-sm">
              <span className="block text-xs">Turnus 1 · cena vybraných termínů</span>
              <span className="block text-base font-semibold tabular-nums">{FORM.total}</span>
            </p>
            <div className="flex shrink-0 items-center gap-2">
              {step > 1 ? (
                <Button
                  variant="secondary"
                  size={step < 4 ? "icon" : "icon-lg"}
                  aria-label="Předchozí krok"
                >
                  <IconArrowLeft aria-hidden />
                </Button>
              ) : null}
              {step < 4 ? (
                <Button>Pokračovat</Button>
              ) : (
                <Button size="lg">Odeslat přihlášku</Button>
              )}
            </div>
          </div>
        </form>
      </main>
    </div>
  )
}
