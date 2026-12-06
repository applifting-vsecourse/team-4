import { type ReactNode } from "react"

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

type OverviewCardProps = {
  title: string
  /** Scope of a term-specific metric, shown before the figure. */
  scope?: ReactNode
  /** The figure or state the organizer acts on. */
  headline: ReactNode
  /** One short line under it. */
  children?: ReactNode
  /** The link to the section; always the card's last element. */
  action: ReactNode
}

export type CzechCountForms = {
  one: string
  few: string
  other: string
}

export function czechCountForm(count: number, forms: CzechCountForms): string {
  if (count === 1) return forms.one
  const lastTwoDigits = count % 100
  return lastTwoDigits >= 2 && lastTwoDigits <= 4 ? forms.few : forms.other
}

export function OverviewMetric({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span className="text-h2">{value}</span>
      <span className="text-sm font-semibold">{label}</span>
    </div>
  )
}

// One section of the event on Přehled: a figure, a line of context and the way in.
export function OverviewCard({ title, scope, headline, children, action }: OverviewCardProps) {
  return (
    <Card
      padding="compact"
      className="row-span-4 grid grid-rows-subgrid"
    >
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {scope ? <CardDescription>{scope}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        <div className="text-sm">{headline}</div>
      </CardContent>
      <CardContent>
        <div className="text-sm">{children}</div>
      </CardContent>
      <CardFooter>{action}</CardFooter>
    </Card>
  )
}
