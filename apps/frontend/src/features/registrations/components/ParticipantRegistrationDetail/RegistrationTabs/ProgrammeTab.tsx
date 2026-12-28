import type { ReactNode } from "react"

import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatCalendarRange } from "@/lib/date"

import {
  type ParticipantRegistration,
  type ParticipantTerm,
} from "@/features/registrations/api/participantRegistrationSchemas"

type ProgrammeTabProps = {
  registration: ParticipantRegistration
  programmeTerms: ParticipantTerm[]
  selectedTerm: ParticipantTerm | undefined
  /** The selected term's programme, owned by another feature. */
  renderProgramme?: (registration: ParticipantRegistration, termId: string) => ReactNode
  onTermChange: (termId: string) => void
}

/** The programme of one term at a time, chosen by a tab per term not cancelled. */
export function ProgrammeTab({
  registration,
  programmeTerms,
  selectedTerm,
  renderProgramme,
  onTermChange,
}: ProgrammeTabProps) {
  if (!selectedTerm) {
    return <p className="text-sm text-muted-foreground">Zatím nejsou vybrané žádné termíny.</p>
  }
  return (
    <Tabs
      value={selectedTerm.termId}
      className="min-w-0"
      onValueChange={onTermChange}
    >
      <HorizontalOverflowViewport>
        <TabsList
          aria-label="Termín programu"
          className="w-max min-w-full"
        >
          {programmeTerms.map((term) => (
            <TabsTrigger
              key={term.termId}
              value={term.termId}
            >
              {term.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </HorizontalOverflowViewport>
      <TabsContent
        value={selectedTerm.termId}
        className="mt-0 min-w-0"
      >
        <div className="pt-1">
          <p className="mb-3 text-sm text-muted-foreground">
            {formatCalendarRange(selectedTerm.startDate, selectedTerm.endDate)}
          </p>
          {renderProgramme?.(registration, selectedTerm.termId)}
        </div>
      </TabsContent>
    </Tabs>
  )
}
