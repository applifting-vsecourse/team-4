import { useMutation, useQueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { accommodationPath } from "@/features/accommodation/api/evaluationQueryOptions"
import { roomProposalKeys } from "@/features/accommodation/api/roomProposalQueryOptions"
import { termRoomProposalSchema } from "@/features/accommodation/api/roomProposalSchemas"

/**
 * "Navrhnout pokoje": queues the room proposal of a term in either mode. The
 * answer is the term in `running`; its query then polls until the proposal is
 * stored. No saved placement changes. The term travels with the request, so
 * switching the term meanwhile stores the answer for the term it was made for.
 */
export function useProposeRooms(organizationId: string, eventId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (termId: string) =>
      termRoomProposalSchema.parse(
        await api
          .post(`${accommodationPath(organizationId, eventId)}/terms/${termId}/room-proposal`)
          .json(),
      ),
    onSuccess: (proposal, termId) => {
      queryClient.setQueryData(roomProposalKeys.term(organizationId, eventId, termId), proposal)
    },
  })
}
