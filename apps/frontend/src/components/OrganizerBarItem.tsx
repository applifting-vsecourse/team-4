import { type ReactNode } from "react"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

type OrganizerBarItemProps = {
  isActive?: boolean
  /** A section that is not built yet: shown, faded, not a link. */
  isDisabled?: boolean
  /** Renders the child (a router `Link`) as the item. */
  asChild?: boolean
  children: ReactNode
}

/** One pill of the organizer bar's navigation; the active one is filled. */
export function OrganizerBarItem({
  isActive = false,
  isDisabled = false,
  asChild = false,
  children,
}: OrganizerBarItemProps) {
  const Component = asChild ? Slot.Root : "span"
  return (
    <Component
      aria-current={isActive ? "page" : undefined}
      aria-disabled={isDisabled || undefined}
      className={cn(
        "flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0",
        isActive
          ? "bg-sidebar-primary text-sidebar-primary-foreground"
          : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        isDisabled && "pointer-events-none opacity-60",
      )}
    >
      {children}
    </Component>
  )
}
