import { useMutation, useQueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { readApiError } from "@/lib/apiError"

import { transportKeys } from "@/features/transport/api/transportQueryOptions"
import { boardingSchema, type EventTransport } from "@/features/transport/api/transportSchemas"
import { withBoarding, type Boarding } from "@/features/transport/lib/boarding"

/**
 * Saves whether one traveller boarded one journey. The list shows a mark only
 * once the server has saved it; a refusal because the list has changed
 * reloads it.
 */
export function useSetBoarded(organizationId: string, eventId: string, boarding: Boarding) {
  const queryClient = useQueryClient()
  const key = transportKeys.event(organizationId, eventId)
  return useMutation({
    mutationFn: async (isBoarded: boolean) =>
      boardingSchema.parse(
        await api
          .put(
            `organizations/${organizationId}/events/${eventId}/transport/terms/${boarding.termId}/${boarding.direction}/travellers/${boarding.registrationId}/boarding`,
            { json: { date: boarding.date, isBoarded } },
          )
          .json(),
      ).isBoarded,
    onSuccess: async (isBoarded) => {
      // A reload that started before the save would answer without the mark
      // and overwrite it: drop it, apply the mark, then load again.
      const isReloading = queryClient.isFetching({ queryKey: key }) > 0
      await queryClient.cancelQueries({ queryKey: key })
      // The rest of the list is as old as its last load, which the printout
      // states, so a mark does not move that time.
      queryClient.setQueryData<EventTransport>(
        key,
        (transport) => (transport ? withBoarding(transport, boarding, isBoarded) : transport),
        { updatedAt: queryClient.getQueryState(key)?.dataUpdatedAt },
      )
      if (isReloading) void queryClient.invalidateQueries({ queryKey: key })
    },
    onError: async (error) => {
      if (readApiError(error).code === "transport_traveller_not_on_trip") {
        await queryClient.invalidateQueries({ queryKey: key })
      }
    },
  })
}
