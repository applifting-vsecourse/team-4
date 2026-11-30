import { createContext, useContext, type ReactNode } from "react"

import { cn } from "@/lib/utils"

type Layout = "inline" | "stacked" | "grid"

const LayoutContext = createContext<Layout>("inline")

type DefinitionListProps = {
  /**
   * `inline`: label left, value right (amounts, dates). `stacked`: label above a longer value.
   * `grid`: stacked pairs side by side in as many columns as the list's width allows, for
   * several short values of one record (S5-T07).
   */
  layout?: Layout
  children: ReactNode
  /** Layout only, e.g. a separator above the list. */
  className?: string
}

// Label and value pairs of a record, e.g. contact details or a payment overview.
export function DefinitionList({ layout = "inline", children, className }: DefinitionListProps) {
  if (layout === "grid") {
    return (
      <LayoutContext value={layout}>
        <div className="@container">
          <dl
            className={cn(
              "grid gap-x-8 gap-y-4 text-sm @lg:grid-cols-2 @4xl:grid-cols-3",
              className,
            )}
          >
            {children}
          </dl>
        </div>
      </LayoutContext>
    )
  }

  return (
    <LayoutContext value={layout}>
      <dl className={cn("text-sm", layout === "inline" ? "space-y-2" : "space-y-3", className)}>
        {children}
      </dl>
    </LayoutContext>
  )
}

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
