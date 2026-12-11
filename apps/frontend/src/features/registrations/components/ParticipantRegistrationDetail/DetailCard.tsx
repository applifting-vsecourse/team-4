import type { ReactNode } from "react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

type DetailCardProps = {
  /** The section's anchor, for links from notifications and other pages. */
  id: string
  title: string
  /** Gaps between several blocks of content. */
  isSpaced?: boolean
  children: ReactNode
}

/** A titled section of the detail; on phones its content reaches closer to the card's edge. */
export function DetailCard({ id, title, isSpaced = false, children }: DetailCardProps) {
  return (
    <Card
      id={id}
      padding="compact"
      className="scroll-mt-20"
    >
      <CardHeader className="md:mt-2">
        <div className="-mx-2 pb-2 md:mx-0">
          <CardTitle>{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="md:mb-2">
        <div className={cn("-mx-2 md:mx-0", isSpaced && "space-y-4")}>{children}</div>
      </CardContent>
    </Card>
  )
}
