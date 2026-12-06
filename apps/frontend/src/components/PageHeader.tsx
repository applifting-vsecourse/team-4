import type { ReactNode } from "react"

type PageHeaderProps = {
  /** Organization shell only. */
  breadcrumb?: ReactNode
  title: ReactNode
  /** Status next to the title, e.g. a badge. */
  badge?: ReactNode
  /** Align statuses to the trailing end of the title row. */
  badgePlacement?: "inline" | "trailing"
  /** Buttons on the right of the title. */
  actions?: ReactNode
  /** Short lines under the title, e.g. the place of an event. */
  description?: ReactNode
  /** Tighter page spacing for dense, already-scoped workspaces. */
  compact?: boolean
  /** Tighter vertical spacing for participant detail headers on phones. */
  compactOnMobile?: boolean
}

// Top of every page with an h1: organization workspace, participant and public
// pages alike. Auth, error, landing and e-mail pages have their own layout.
export function PageHeader({
  breadcrumb,
  title,
  badge,
  badgePlacement = "inline",
  actions,
  description,
  compact: isCompact = false,
  compactOnMobile: isCompactOnMobile = false,
}: PageHeaderProps) {
  return (
    <header className={isCompact ? "mb-4" : isCompactOnMobile ? "mb-4 md:mb-8" : "mb-8"}>
      {breadcrumb}
      <div
        className={
          isCompactOnMobile
            ? "flex flex-wrap items-start justify-between gap-2 md:gap-4"
            : "flex flex-wrap items-start justify-between gap-4"
        }
      >
        <div className={badgePlacement === "trailing" ? "min-w-0 flex-1" : "min-w-0"}>
          <div
            className={
              isCompactOnMobile
                ? "flex flex-wrap items-center gap-2 md:gap-3"
                : "flex flex-wrap items-center gap-3"
            }
          >
            <h1 className="text-h2 break-words">{title}</h1>
            {badgePlacement === "inline" ? badge : null}
            {badge && badgePlacement === "trailing" ? <div className="ml-auto">{badge}</div> : null}
          </div>
          {description ? (
            <div
              className={
                isCompactOnMobile
                  ? "mt-1 space-y-1 text-sm text-muted-foreground md:mt-2"
                  : "mt-2 space-y-1 text-sm text-muted-foreground"
              }
            >
              {description}
            </div>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </div>
    </header>
  )
}
