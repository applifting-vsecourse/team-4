import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { api } from "@/lib/api-client"
import { readApiError } from "@/lib/apiError"

import { transportKeys } from "@/features/transport/api/transportQueryOptions"
import { boardingSchema, type EventTransport } from "@/features/transport/api/transportSchemas"
import { boardingFailure, withBoarding, type Boarding } from "@/features/transport/lib/boarding"

type BoardingMark = { boarding: Boarding; isBoarded: boolean }

/**
 * Saves whether one traveller boarded one journey. The list shows a mark only
 * once the server has saved it; a refusal because the list has changed
 * reloads it. The journey travels with the mark, and a failure is reported
 * here, so both hold when the organizer opens another journey meanwhile.
 */
export function useSetBoarded(organizationId: string, eventId: string) {
  const queryClient = useQueryClient()
  const key = transportKeys.event(organizationId, eventId)
  return useMutation({
    mutationFn: async ({ boarding, isBoarded }: BoardingMark) =>
      boardingSchema.parse(
        await api
          .put(
            `organizations/${organizationId}/events/${eventId}/transport/terms/${boarding.termId}/${boarding.direction}/travellers/${boarding.registrationId}/boarding`,
            { json: { date: boarding.date, isBoarded } },
          )
          .json(),
      ).isBoarded,
    onSuccess: async (isBoarded, { boarding }) => {
      // A reload that started before the save would answer without the mark
      // and overwrite it: drop it, apply the mark, then load again.
      const isReloading = queryClient.isFetching({ queryKey: key }) > 0
      // Writing the mark clears a failed refresh, so an old list would look
      // current: it is loaded again, and a repeated failure is shown again.
      const hasFailed = queryClient.getQueryState(key)?.status === "error"
      await queryClient.cancelQueries({ queryKey: key })
      // The rest of the list is as old as its last load, which the printout
      // states, so a mark does not move that time.
      queryClient.setQueryData<EventTransport>(
        key,
        (transport) => (transport ? withBoarding(transport, boarding, isBoarded) : transport),
        { updatedAt: queryClient.getQueryState(key)?.dataUpdatedAt },
      )
      if (isReloading || hasFailed) void queryClient.invalidateQueries({ queryKey: key })
    },
    onError: async (error) => {
      toast.error(boardingFailure(error))
      if (readApiError(error).code === "transport_traveller_not_on_trip") {
        await queryClient.invalidateQueries({ queryKey: key })
      }
    },
  })
}
