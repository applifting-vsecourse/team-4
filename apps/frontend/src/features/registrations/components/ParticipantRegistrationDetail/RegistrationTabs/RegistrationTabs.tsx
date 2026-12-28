import type { ReactNode } from "react"

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

import {
  type ParticipantRegistration,
  type ParticipantRegistrationDetail,
  type ParticipantTerm,
} from "@/features/registrations/api/participantRegistrationSchemas"
import { type RegistrationChange } from "@/features/registrations/api/registrationChangeSchemas"
import { DetailsTab } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/DetailsTab"
import { DetailTabContent } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/DetailTabContent"
import { HistoryTab } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/HistoryTab"
import { PaymentsTab } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/PaymentsTab/PaymentsTab"
import { ProgrammeTab } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/ProgrammeTab"
import { StayTab } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/StayTab"
import {
  isParticipantRegistrationTab,
  type ParticipantRegistrationTab,
} from "@/features/registrations/lib/participantRegistrationTabs"

type RegistrationTabsProps = {
  registrationId: string
  registration: ParticipantRegistrationDetail
  hasConfirmedTerm: boolean
  activeTab: ParticipantRegistrationTab
  onTabChange: (tab: ParticipantRegistrationTab, programmeTermId?: string) => void
  renderRooms?: (registration: ParticipantRegistration, termId: string) => ReactNode
  renderProgramme?: (registration: ParticipantRegistration, termId: string) => ReactNode
  programmeTerms: ParticipantTerm[]
  selectedProgrammeTerm: ParticipantTerm | undefined
  onProgrammeTermChange: (termId: string) => void
  /** Newest first. */
  changes: RegistrationChange[]
  /** The change a link points at, opened in the history. */
  openChangeId: string | undefined
}

/** The parts of the registration, one tab each. */
export function RegistrationTabs({
  registrationId,
  registration,
  hasConfirmedTerm,
  activeTab,
  onTabChange,
  renderRooms,
  renderProgramme,
  programmeTerms,
  selectedProgrammeTerm,
  onProgrammeTermChange,
  changes,
  openChangeId,
}: RegistrationTabsProps) {
  return (
    <Tabs
      variant="attached"
      mobileVariant="flush"
      mobileTabStyle="quiet"
      value={activeTab}
      className="min-w-0"
      onValueChange={(value) => {
        if (isParticipantRegistrationTab(value)) {
          onTabChange(value, value === "program" ? selectedProgrammeTerm?.termId : undefined)
        }
      }}
    >
      <TabsList aria-label="Části přihlášky">
        <TabsTrigger value="stay">Pobyt</TabsTrigger>
        <TabsTrigger value="payments">Platby</TabsTrigger>
        <TabsTrigger value="program">Program</TabsTrigger>
        <TabsTrigger value="details">Údaje přihlášky</TabsTrigger>
        <TabsTrigger value="history">Historie</TabsTrigger>
      </TabsList>
      <DetailTabContent value="stay">
        <StayTab
          registration={registration}
          renderRooms={renderRooms}
        />
      </DetailTabContent>
      <DetailTabContent value="payments">
        <PaymentsTab
          registration={registration}
          hasConfirmedTerm={hasConfirmedTerm}
        />
      </DetailTabContent>
      <DetailTabContent value="program">
        <ProgrammeTab
          registration={registration}
          programmeTerms={programmeTerms}
          selectedTerm={selectedProgrammeTerm}
          renderProgramme={renderProgramme}
          onTermChange={onProgrammeTermChange}
        />
      </DetailTabContent>
      <DetailTabContent value="details">
        <DetailsTab
          registrationId={registrationId}
          registration={registration}
          hasConfirmedTerm={hasConfirmedTerm}
        />
      </DetailTabContent>
      <DetailTabContent value="history">
        <HistoryTab
          changes={changes}
          openId={openChangeId}
        />
      </DetailTabContent>
    </Tabs>
  )
}
