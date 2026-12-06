import { useLayoutEffect, useRef, type ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { Slot } from "radix-ui"

import { ROUTES } from "@/app/routes"
import { BrandMark } from "@/components/BrandMark"
import { cn } from "@/lib/utils"

type OrganizerBarProps = {
  /** The organization and, inside an event, the event switcher: a path from left to right. */
  switchers: ReactNode
  /** Theme and account, at the end of the first row. */
  actions: ReactNode
  /** The navigation of the organization or event, when the current page needs it. */
  navigation?: ReactNode
}

/**
 * The dark green bar of every organizer page (S5-T03): the brand, the switchers and the account,
 * then the navigation below. The organization and the event are always on it, so the page's own
 * breadcrumb starts inside the event. Its rows share the width of `WorkspacePage`.
 */
export function OrganizerBar({ switchers, actions, navigation }: OrganizerBarProps) {
  const ref = useRef<HTMLElement>(null)
  // Its height, which changes as its rows wrap, as `--organizer-bar-height` on the page: a
  // sticky panel below it starts there and fits the rest of the viewport.
  useLayoutEffect(() => {
    const bar = ref.current
    if (!bar || typeof ResizeObserver === "undefined") return
    const root = document.documentElement
    const publish = () =>
      root.style.setProperty("--organizer-bar-height", `${bar.getBoundingClientRect().height}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(bar)
    return () => {
      observer.disconnect()
      root.style.removeProperty("--organizer-bar-height")
    }
  }, [])

  return (
    <header
      ref={ref}
      data-slot="organizer-bar"
      className="sticky top-0 z-40 min-h-15 bg-sidebar text-sidebar-foreground print:hidden"
    >
      <div
        className={cn(
          "mx-auto flex w-full max-w-440 flex-wrap items-center gap-x-6 gap-y-2 px-6 py-2.5",
        )}
      >
        <Link
          to={ROUTES.home}
          className="flex shrink-0 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <BrandMark />
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-1">{switchers}</div>
        <div className="flex shrink-0 items-center gap-1">{actions}</div>
      </div>
      {navigation ? (
        /* Each navigation item adds px-3, aligning its icon with the brand's px-6 inset. */
        <div className="mx-auto w-full max-w-440 px-3 pb-3">{navigation}</div>
      ) : null}
    </header>
  )
}

/** The "/" between the organization and the event switcher. */
export function OrganizerBarSeparator() {
  return (
    <span
      aria-hidden
      className="px-1 text-sidebar-foreground/60"
    >
      /
    </span>
  )
}

type OrganizerBarItemProps = {
  isActive?: boolean
  /** A section that is not built yet: shown, faded, not a link. */
  isDisabled?: boolean
  /** Renders the child (a router `Link`) as the item. */
  asChild?: boolean
  children: ReactNode
}

/** One pill of the bar's navigation; the active one is filled. */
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
