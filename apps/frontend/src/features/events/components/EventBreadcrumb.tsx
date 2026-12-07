import type { ReactNode } from "react"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

type EventBreadcrumbProps = {
  /** An optional linked section above the page's parent, e.g. "Přihlášky". */
  ancestor?: ReactNode
  /** A link to the page this one belongs to, e.g. "Přihlášky". */
  parent: ReactNode
  /** The current page, e.g. the participant's name. */
  current: string
}

// The organization and event are on the organizer bar; a sub-page starts with its page parent.
// A more deeply nested page can add an ancestor before it without changing two-level breadcrumbs.
export function EventBreadcrumb({ ancestor, parent, current }: EventBreadcrumbProps) {
  return (
    <Breadcrumb className="mb-4">
      <BreadcrumbList>
        {ancestor ? (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>{ancestor}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        ) : null}
        <BreadcrumbItem>
          <BreadcrumbLink asChild>{parent}</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>{current}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}
