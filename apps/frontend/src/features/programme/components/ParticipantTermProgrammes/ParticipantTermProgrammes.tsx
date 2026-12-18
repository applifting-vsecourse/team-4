import { useQuery } from "@tanstack/react-query"

import { participantProgrammeQueryOptions } from "@/features/programme/api/programmeQueryOptions"
import {
  ParticipantProgramme,
  type ParticipantProgrammeTerm,
} from "@/features/programme/components/ParticipantTermProgrammes/ParticipantProgramme"
import { groupByDay } from "@/features/programme/lib/programmeDays"

type ParticipantTermProgrammesProps = {
  registrationId: string
  term: {
    termId: string
    label: string
    status: "pending" | "confirmed" | "waitlisted"
  }
}

// Moje přihlášky → Detail přihlášky → Program (F65). Only the selected,
// confirmed term is requested; an unconfirmed term gets no request.
export function ParticipantTermProgrammes({
  registrationId,
  term,
}: ParticipantTermProgrammesProps) {
  const query = useQuery({
    ...participantProgrammeQueryOptions(registrationId, term.termId),
    enabled: term.status === "confirmed",
  })

  const programme: ParticipantProgrammeTerm = {
    id: term.termId,
    label: term.label,
    status: term.status,
    days: groupByDay(query.data?.items ?? []),
    isLoading: term.status === "confirmed" && query.isPending && !query.isError,
    isLoadFailed: query.isError,
    isRetrying: query.isFetching,
  }

  return (
    <ParticipantProgramme
      term={programme}
      onRetry={() => void query.refetch()}
    />
  )
}
