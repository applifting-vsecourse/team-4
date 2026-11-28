import { type ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

type CardLinkProps = {
  title: string
  /** Where a click anywhere on the card leads. */
  to: string
  params: { organizationId: string; eventId: string }
  children: ReactNode
}

// A card that is one link: a click anywhere, including on a chart, opens the
// section it summarises.
export function CardLink({ title, to, params, children }: CardLinkProps) {
  return (
    <Link
      to={to}
      params={params}
      className="block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Card className="h-full">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="flex-1">{children}</CardContent>
      </Card>
    </Link>
  )
}
