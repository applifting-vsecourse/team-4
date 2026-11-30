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
  /** A link to the page this one belongs to, e.g. "Přihlášky". */
  parent: ReactNode
  /** The current page, e.g. the participant's name. */
  current: string
}

// "Přihlášky / Jakub Dvořák". The organization and the event are on the organizer bar, so a
// sub-page names only its parent page; a page of the bar's navigation has no breadcrumb.
export function EventBreadcrumb({ parent, current }: EventBreadcrumbProps) {
  return (
    <Breadcrumb className="mb-4">
      <BreadcrumbList>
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
