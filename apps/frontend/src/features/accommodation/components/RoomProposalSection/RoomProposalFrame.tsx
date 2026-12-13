import type { ReactNode } from "react"

import { PageSection } from "@/components/PageSection"

export function RoomProposalFrame({ children }: { children: ReactNode }) {
  return (
    <PageSection
      title="Návrh pokojů"
      headingId="room-proposal-heading"
    >
      {children}
    </PageSection>
  )
}
