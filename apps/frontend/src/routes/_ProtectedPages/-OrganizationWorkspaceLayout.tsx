import type { ReactNode } from "react"
import { useParams } from "@tanstack/react-router"

import { ThemeSwitcher } from "@/components/Header/ThemeSwitcher"
import { Main } from "@/components/Main"
import { OrganizerBar } from "@/components/OrganizerBar"
import { OrganizerBarSeparator } from "@/components/OrganizerBarSeparator"

import { HeaderMenu } from "@/features/auth/components/HeaderMenu"
import { EventNavigation } from "@/features/events/components/EventNavigation/EventNavigation"
import { EventSwitcher } from "@/features/events/components/EventSwitcher/EventSwitcher"
import { OrganizationNavigation } from "@/features/organizations/components/OrganizationNavigation"
import { OrganizationSwitcher } from "@/features/organizations/components/OrganizationSwitcher"

/** Shared organizer workspace shell, with or without an active organization and event. */
export function OrganizationWorkspaceLayout({
  organizationId,
  showOrganizationNavigation: shouldShowOrganizationNavigation = true,
  children,
}: {
  organizationId?: string
  showOrganizationNavigation?: boolean
  children: ReactNode
}) {
  const { eventId } = useParams({ strict: false })
  const event = organizationId && eventId ? { organizationId, eventId } : null

  return (
    <>
      <OrganizerBar
        switchers={
          <>
            <OrganizationSwitcher />
            {event ? (
              <>
                <OrganizerBarSeparator />
                <EventSwitcher {...event} />
              </>
            ) : null}
          </>
        }
        actions={
          <>
            <ThemeSwitcher />
            <HeaderMenu />
          </>
        }
        navigation={
          event ? (
            <EventNavigation {...event} />
          ) : shouldShowOrganizationNavigation ? (
            <OrganizationNavigation organizationId={organizationId} />
          ) : null
        }
      />
      <Main className="min-h-svh">{children}</Main>
    </>
  )
}
