import { type ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"

type CardLinkProps = {
  title: string
  /** Where a click anywhere on the card leads. */
  to: string
  params: { organizationId: string; eventId: string }
  /** Names the destination, e.g. "Zobrazit přihlášky". */
  action: string
  children: ReactNode
}

// A card that is one link: a click anywhere, including on a chart, opens the
// section it summarises.
export function CardLink({ title, to, params, action, children }: CardLinkProps) {
  return (
    <Link
      to={to}
      params={params}
      className="group block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Card className="h-full">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>{children}</CardContent>
        <CardFooter className="mt-auto">
          <span className="inline-flex items-center gap-1 text-sm font-medium group-hover:underline">
            {action}
            <ArrowRight className="size-4 shrink-0" />
          </span>
        </CardFooter>
      </Card>
    </Link>
  )
}
