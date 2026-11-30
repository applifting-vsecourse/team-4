import type { ReactNode } from "react"

/**
 * The content of one page of the organization's workspace (below the
 * organizer bar): one width and the same side margins as the bar on every page, so moving
 * between Přehled, Přihlášky, Ubytování and the rest never shifts the content.
 * The frame grows with the window up to 1760 px (S5-T07), so tables and charts get the
 * extra width; a form or a long text sits inside at a readable width, aligned to the same
 * left edge.
 */
export function WorkspacePage({ children }: { children: ReactNode }) {
  return <section className="mx-auto w-full max-w-440 px-6 py-8 md:py-10">{children}</section>
}
