import { useEffect, useRef } from "react"

import { SECTIONS } from "@/app/routes"

import { type ParticipantRegistrationTab } from "@/features/registrations/components/ParticipantRegistrationDetail/lib/participantRegistrationTabs"

type UseHashTargetScrollOptions = {
  /** The link's hash without `#`; empty when it has none. */
  anchor: string
  hashTab: ParticipantRegistrationTab | undefined
  activeTab: ParticipantRegistrationTab
  isLoaded: boolean
  isChangesPending: boolean
  isTargetRequestLoaded: boolean
}

/**
 * Scrolls once to the section or change request the link's hash points at. Hash navigation can
 * run before async content exists, so it waits for the target's tab and entry to render.
 */
export function useHashTargetScroll({
  anchor,
  hashTab,
  activeTab,
  isLoaded,
  isChangesPending,
  isTargetRequestLoaded,
}: UseHashTargetScrollOptions) {
  const lastScrolledHash = useRef<string | null>(null)
  const isChangeRequestTarget = hashTab === "history" && anchor !== SECTIONS.changeRequests

  useEffect(() => {
    if (lastScrolledHash.current !== anchor) lastScrolledHash.current = null
    if (!isLoaded || !anchor || activeTab !== hashTab || lastScrolledHash.current === anchor) return
    if (isChangeRequestTarget && isChangesPending) return

    const target =
      document.getElementById(anchor) ??
      (isChangeRequestTarget ? document.getElementById(SECTIONS.changeRequests) : null)
    if (!target?.isConnected || target.getClientRects().length === 0) return

    target.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    })
    lastScrolledHash.current = anchor
  }, [
    activeTab,
    anchor,
    isChangesPending,
    hashTab,
    isChangeRequestTarget,
    isLoaded,
    isTargetRequestLoaded,
  ])
}
