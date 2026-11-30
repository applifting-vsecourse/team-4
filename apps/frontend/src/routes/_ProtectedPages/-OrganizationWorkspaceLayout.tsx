import type { ReactNode } from "react"
import { useParams } from "@tanstack/react-router"

import { ThemeSwitcher } from "@/components/Header/ThemeSwitcher"
import { Main } from "@/components/MainLandmark"
import { OrganizerBar, OrganizerBarSeparator } from "@/components/OrganizerBar"

import { HeaderMenu } from "@/features/auth/components/HeaderMenu"
import { EventNavigation } from "@/features/events/components/EventNavigation"
import { EventSwitcher } from "@/features/events/components/EventSwitcher"
import { OrganizationNavigation } from "@/features/organizations/components/OrganizationNavigation"
import { OrganizationSwitcher } from "@/features/organizations/components/OrganizationSwitcher"

/** Shared organizer workspace shell, with or without an active organization and event. */
export function OrganizationWorkspaceLayout({
  organizationId,
  children,
}: {
  organizationId?: string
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
          ) : (
            <OrganizationNavigation organizationId={organizationId} />
          )
        }
      />
      <Main className="min-h-svh">{children}</Main>
    </>
  )
}
