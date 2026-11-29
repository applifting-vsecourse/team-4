import { type ReactNode } from "react"

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"

type OverviewCardProps = {
  title: string
  /** The figure or state the organizer acts on. */
  headline: ReactNode
  /** One short line under it. */
  children?: ReactNode
  /** The link to the section; always the card's last element. */
  action: ReactNode
}

// One section of the event on Přehled: a figure, a line of context and the way in.
export function OverviewCard({ title, headline, children, action }: OverviewCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 text-sm">
          <div className="text-h2">{headline}</div>
          {children}
        </div>
      </CardContent>
      <CardFooter className="mt-auto">{action}</CardFooter>
    </Card>
  )
}
