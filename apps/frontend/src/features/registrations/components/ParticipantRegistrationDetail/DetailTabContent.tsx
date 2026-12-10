import type { ReactNode } from "react"

import { TabsContent } from "@/components/ui/tabs"

import { type ParticipantRegistrationTab } from "@/features/registrations/components/ParticipantRegistrationDetail/lib/participantRegistrationTabs"

export function DetailTabContent({
  value,
  children,
}: {
  value: ParticipantRegistrationTab
  children: ReactNode
}) {
  return (
    <TabsContent
      value={value}
      forceMount
      className="mt-0 min-w-0 data-[state=inactive]:hidden"
    >
      {children}
    </TabsContent>
  )
}
