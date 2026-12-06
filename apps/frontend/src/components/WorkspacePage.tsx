import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type WorkspacePageProps = {
  children: ReactNode
  /**
   * `full` for data views (tables, charts); `form` keeps a page of forms or settings at a
   * readable width, at the same left edge.
   */
  width?: "full" | "form"
  /** Reduce outer vertical padding for dense workspace screens. */
  compact?: boolean
}

/**
 * The content of one page of the organization's workspace (below the
 * organizer bar): one width and the same side margins as the bar on every page, so moving
 * between Přehled, Přihlášky, Ubytování and the rest never shifts the content.
 * The frame grows with the window up to 1760 px (S5-T07), so tables and charts get the
 * extra width; a page of forms sits inside at a readable width, aligned to the same left edge.
 */
export function WorkspacePage({
  children,
  width = "full",
  compact: isCompact = false,
}: WorkspacePageProps) {
  return (
    <section
      className={cn("mx-auto w-full max-w-440 px-6", isCompact ? "py-6 md:py-8" : "py-8 md:py-10")}
    >
      {width === "form" ? <div className="max-w-6xl">{children}</div> : children}
    </section>
  )
}
