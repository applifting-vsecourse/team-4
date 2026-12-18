import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Notice } from "@/components/Notice"
import { Skeleton } from "@/components/ui/skeleton"
import { type TermParticipation } from "@/lib/participation"

import { ProgrammeList } from "@/features/programme/components/ParticipantTermProgrammes/ProgrammeList"
import type { ProgrammeDay } from "@/features/programme/components/ProgrammeDaySection/ProgrammeDaySection"

export type ParticipantProgrammeTerm = {
  id: string
  label: string
  status: Exclude<TermParticipation, "cancelled">
  days: ProgrammeDay[]
  /** The programme of this term could not be loaded. */
  isLoadFailed?: boolean
  isRetrying?: boolean
  /** The programme is still being read. */
  isLoading?: boolean
}

// Moje přihlášky → Detail přihlášky → Program (F65): the selected term's
// programme is shown directly; an unconfirmed term never requests or reveals
// programme items.
type ParticipantProgrammeProps = {
  term: ParticipantProgrammeTerm
  onRetry?: () => void
}

export function ParticipantProgramme({ term, onRetry }: ParticipantProgrammeProps) {
  return (
    <div className="min-w-0">
      {term.status !== "confirmed" ? (
        <Notice
          tone="info"
          title="Program je dostupný až po potvrzení účasti v tomto termínu."
        />
      ) : term.isLoading ? (
        <LoadingBlock label="Načítání programu">
          <Skeleton className="h-24 w-full" />
        </LoadingBlock>
      ) : term.isLoadFailed ? (
        <LoadError
          title="Program se nepodařilo načíst"
          onRetry={onRetry}
          isRetrying={term.isRetrying}
        />
      ) : term.days.length === 0 ? (
        <p className="text-sm">Program zatím není připravený.</p>
      ) : (
        <ProgrammeList
          days={term.days}
          initialOpenDayId={term.days.find((day) => day.items.length > 0)?.id}
        />
      )}
    </div>
  )
}
