import { useEffect, useState, type ReactNode } from "react"
import { IconChevronDown } from "@tabler/icons-react"
import { useRouter } from "@tanstack/react-router"

import "./collapsible-section.css"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"

type CollapsibleSectionProps = {
  headingId: string
  title: string
  /** Shown in the heading before the chevron, e.g. a count that stays in view while folded. */
  badge?: ReactNode
  /** Keep a heading's count next to its title rather than at the trailing edge. */
  badgePlacement?: "trailing" | "title"
  children: ReactNode
  actions?: ReactNode
  afterContent?: ReactNode
  /** Render the section expanded without a disclosure control. */
  alwaysOpen?: boolean
}

const storageKey = (pathname: string, headingId: string) =>
  `akcio:collapsible-section:${pathname}:${headingId}`

function readOpenState(key: string) {
  if (typeof window === "undefined") return true

  try {
    const savedState = window.localStorage.getItem(key)
    return savedState === null || savedState === "open"
  } catch {
    return true
  }
}

function saveOpenState(key: string, isOpen: boolean) {
  if (typeof window === "undefined") return

  try {
    window.localStorage.setItem(key, isOpen ? "open" : "closed")
  } catch {
    // Collapsing sections still works if browser storage is unavailable.
  }
}

export function CollapsibleSection({
  headingId,
  title,
  badge,
  badgePlacement = "trailing",
  children,
  actions,
  afterContent,
  alwaysOpen = false,
}: CollapsibleSectionProps) {
  const router = useRouter({ warn: false })
  const pathname = typeof window === "undefined" ? "/" : window.location.pathname
  const sectionStorageKey = storageKey(pathname, headingId)
  const [isOpen, setIsOpen] = useState(() => readOpenState(sectionStorageKey))

  useEffect(() => {
    const isAnchorTarget = router?.state.location.hash === headingId
    setIsOpen(isAnchorTarget || readOpenState(sectionStorageKey))
  }, [headingId, router, sectionStorageKey])

  useEffect(
    () =>
      router?.subscribe("onBeforeLoad", ({ toLocation }) => {
        if (toLocation.hash === headingId) setIsOpen(true)
      }),
    [router, headingId],
  )

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    saveOpenState(sectionStorageKey, open)
  }

  if (alwaysOpen) {
    return (
      <section aria-labelledby={headingId}>
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-4">
          <h2
            id={headingId}
            className="min-w-0 flex-1 text-h4 font-extrabold"
          >
            {title}
          </h2>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
        <div data-collapsible-section-content="">
          <div className="min-h-0">
            <div className="pt-4">{children}</div>
          </div>
        </div>
        {afterContent}
      </section>
    )
  }

  return (
    <Collapsible
      asChild
      open={isOpen}
      onOpenChange={handleOpenChange}
    >
      <section aria-labelledby={headingId}>
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-4">
          <h2
            id={headingId}
            // The trigger's padding gives its hover a margin; pulling it outwards keeps
            // the title and the chevron in line with the page and the content below.
            className={cn("-ml-2.5 min-w-0 flex-1 text-h4", !actions && "-mr-2.5")}
          >
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="group h-auto min-h-9 w-full"
              >
                <span className="flex w-full items-center justify-between gap-2 px-2.5">
                  <span className="text-left text-h4 font-extrabold whitespace-normal">
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {title}
                      {badgePlacement === "title" ? badge : null}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {badgePlacement === "trailing" ? badge : null}
                    <IconChevronDown
                      aria-hidden
                      className="group-data-[state=open]:rotate-180 motion-safe:transition-transform motion-safe:duration-200"
                    />
                  </span>
                </span>
              </Button>
            </CollapsibleTrigger>
          </h2>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
        <CollapsibleContent
          forceMount
          data-collapsible-section-content=""
          inert={!isOpen}
        >
          <div className="min-h-0">
            <div className="pt-4">{children}</div>
          </div>
        </CollapsibleContent>
        {afterContent}
      </section>
    </Collapsible>
  )
}
