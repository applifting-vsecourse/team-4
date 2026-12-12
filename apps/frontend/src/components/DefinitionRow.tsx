import { useContext, type ReactNode } from "react"

import { DefinitionListLayoutContext as LayoutContext } from "@/components/definitionListLayout"
import { cn } from "@/lib/utils"

type DefinitionRowProps = {
  label: string
  children: ReactNode
  /** The total of an inline list, e.g. „Zbývá zaplatit“: a bold label below a separator. */
  isEmphasised?: boolean
  /** Only when a link points at the row (`#strava`). */
  id?: string
}

export function DefinitionRow({ label, children, isEmphasised = false, id }: DefinitionRowProps) {
  const layout = useContext(LayoutContext)

  if (layout !== "inline") {
    return (
      <div
        id={id}
        className="min-w-0 space-y-1"
      >
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="wrap-break-word">{children}</dd>
      </div>
    )
  }

  return (
    <div
      id={id}
      className={cn(
        "flex flex-wrap justify-between gap-x-4 gap-y-1",
        isEmphasised && "items-baseline not-first:border-t not-first:border-border not-first:pt-2",
      )}
    >
      <dt className={isEmphasised ? "font-medium" : "text-muted-foreground"}>{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  )
}
