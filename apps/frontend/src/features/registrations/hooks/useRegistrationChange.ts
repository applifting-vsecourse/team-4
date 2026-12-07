import { useMutation, useQueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { eventRegistrationKeys } from "@/features/registrations/api/eventRegistrationQueryOptions"
import { participantRegistrationKeys } from "@/features/registrations/api/participantRegistrationQueryOptions"
import {
  changePreviewSchema,
  registrationChangeSchema,
  submittedChangeSchema,
  type ChangeProposal,
  type SubmitChangeInput,
} from "@/features/registrations/api/registrationChangeSchemas"
import { roommateWishesKey } from "@/features/registrations/api/roommateWishQueryOptions"

/**
 * Whose change it is: the participant's own or the organizer's for them. The
 * same review runs against either side's endpoints.
 */
export type ChangeTarget =
  | { kind: "own"; registrationId: string }
  | { kind: "managed"; organizationId: string; eventId: string; registrationId: string }

const changesPath = (target: ChangeTarget) =>
  target.kind === "own"
    ? `participant/registrations/${target.registrationId}/changes`
    : `organizations/${target.organizationId}/events/${target.eventId}/registrations/${target.registrationId}/changes`

/** What the change would do; nothing is saved. */
export function usePreviewChange(target: ChangeTarget) {
  return useMutation({
    mutationFn: async (proposal: ChangeProposal) =>
      changePreviewSchema.parse(
        await api.post(`${changesPath(target)}/preview`, { json: proposal }).json(),
      ),
  })
}

/**
 * Makes the change or files the request. A refusal (stale, approval or
 * waitlist consent) is thrown for the caller to explain; nothing is cached as
 * success then. The organizer's change is always made at once.
 */
export function useSubmitChange(target: ChangeTarget) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: SubmitChangeInput) => {
      if (target.kind === "own") {
        return submittedChangeSchema.parse(
          await api.post(changesPath(target), { json: input }).json(),
        )
      }
      // Made at once: there is no approval to expect.
      const change = registrationChangeSchema.parse(
        await api
          .post(changesPath(target), { json: { ...input, expectsApproval: undefined } })
          .json(),
      )
      return { outcome: "applied" as const, change }
    },
    onSuccess: () => {
      // Let the caller leave the editor before refreshed data can unmount it.
      void queryClient.invalidateQueries({
        queryKey:
          target.kind === "own"
            ? participantRegistrationKeys.all()
            : eventRegistrationKeys.event(target.organizationId, target.eventId),
      })
      if (target.kind === "own") {
        void queryClient.invalidateQueries({ queryKey: roommateWishesKey(target.registrationId) })
      }
    },
  })
}

/** The organizer approves or rejects a request; both are safe to repeat. */
export function useDecideChange(organizationId: string, eventId: string, registrationId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      changeId,
      decision,
    }: {
      changeId: string
      decision: "approve" | "reject"
    }) =>
      registrationChangeSchema.parse(
        await api
          .post(
            `organizations/${organizationId}/events/${eventId}/registrations/${registrationId}/changes/${changeId}/${decision}`,
          )
          .json(),
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: eventRegistrationKeys.event(organizationId, eventId),
      }),
  })
}
