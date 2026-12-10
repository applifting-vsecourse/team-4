import { useEffect } from "react"

import { type ParticipantRegistration } from "@/features/registrations/api/participantRegistrationSchemas"
import { type ParticipantRegistrationTab } from "@/features/registrations/components/ParticipantRegistrationDetail/lib/participantRegistrationTabs"
import { programmeTermsOf } from "@/features/registrations/components/ParticipantRegistrationDetail/lib/participantRegistrationView"

type UseProgrammeTermOptions = {
  registration: ParticipantRegistration | undefined
  activeTab: ParticipantRegistrationTab
  selectedProgrammeTermId: string | undefined
  onProgrammeTermChange: (termId: string, options?: { replace?: boolean }) => void
}

/**
 * The term whose programme shows: the one in the URL, else the first term not cancelled. On the
 * programme tab the URL is corrected to it without a new history entry.
 */
export function useProgrammeTerm({
  registration,
  activeTab,
  selectedProgrammeTermId,
  onProgrammeTermChange,
}: UseProgrammeTermOptions) {
  const programmeTerms = programmeTermsOf(registration)
  const selectedProgrammeTerm =
    programmeTerms.find((term) => term.termId === selectedProgrammeTermId) ?? programmeTerms[0]

  useEffect(() => {
    if (
      activeTab === "program" &&
      selectedProgrammeTerm &&
      selectedProgrammeTermId !== selectedProgrammeTerm.termId
    ) {
      onProgrammeTermChange(selectedProgrammeTerm.termId, { replace: true })
    }
  }, [activeTab, onProgrammeTermChange, selectedProgrammeTerm, selectedProgrammeTermId])

  return { programmeTerms, selectedProgrammeTerm }
}
