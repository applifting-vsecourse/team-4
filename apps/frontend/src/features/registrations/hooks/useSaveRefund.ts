import { useMutation, useQueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { eventRegistrationKeys } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { registrationDetailSchema } from "@/features/registrations/api/eventRegistrationSchemas"

export type RefundFields = {
  amountMinor: number
  /** `yyyy-MM-dd`. */
  refundedOn: string
  note: string | null
}

export type RefundCreate = RefundFields & {
  /** One per attempt at the same content; a retry sends the same key. */
  submissionKey: string
}

type RefundChange =
  | { kind: "create"; input: RefundCreate }
  | { kind: "update"; refundId: string; input: RefundFields }
  | { kind: "delete"; refundId: string }

/**
 * Records, corrects or removes a refund already made. The answer is the
 * registration read back from the database; it replaces the cached detail and
 * everything of the event is invalidated, so balances reload everywhere.
 */
export function useSaveRefund(organizationId: string, eventId: string, registrationId: string) {
  const queryClient = useQueryClient()
  const path = `organizations/${organizationId}/events/${eventId}/registrations/${registrationId}/refunds`
  return useMutation({
    mutationFn: async (change: RefundChange) => {
      const request =
        change.kind === "create"
          ? api.post(path, { json: change.input })
          : change.kind === "update"
            ? api.put(`${path}/${change.refundId}`, { json: change.input })
            : api.delete(`${path}/${change.refundId}`)
      return registrationDetailSchema.parse(await request.json())
    },
    onSuccess: (registration) => {
      queryClient.setQueryData(
        eventRegistrationKeys.detail(organizationId, eventId, registrationId),
        registration,
      )
    },
    // A refusal means the shown records are old, so they reload after it too.
    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: eventRegistrationKeys.event(organizationId, eventId),
      })
    },
  })
}
