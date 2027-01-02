import { useMutation, useQueryClient } from "@tanstack/react-query"

import { api, HTTPError } from "@/lib/api-client"

import { placementKeys, placementsPath } from "@/features/accommodation/api/placementQueryOptions"
import {
  placementWarningsErrorSchema,
  termPlacementsSchema,
  type ConfirmableWarning,
  type TermPlacements,
} from "@/features/accommodation/api/placementSchemas"
import { roomProposalKeys } from "@/features/accommodation/api/roomProposalQueryOptions"

/** One change of one participant's placement in the term. */
export type PlacementChange =
  /** Into a room or to another one; the room's warnings must all be confirmed. */
  | {
      kind: "place"
      roomId: string
      confirmWarnings: ConfirmableWarning[]
      /** Locks the placement as it is saved; unset keeps the current lock. */
      lock?: boolean
    }
  | { kind: "remove" }
  | { kind: "lock"; isLocked: boolean }

type PlacementSave = { termId: string; registrationId: string; change: PlacementChange }

export type PlacementResult =
  | { kind: "saved"; placements: TermPlacements }
  /**
   * The room would warn about more than confirmed; nothing was saved. The board
   * was behind the room the server checked: `reloaded` settles once the
   * placements have reloaded.
   */
  | { kind: "needs_confirmation"; warnings: ConfirmableWarning[]; reloaded: Promise<void> }

/**
 * Saves one change of a participant's room or lock in the term. The answer is
 * the term's placements read back from the database; it replaces the cache, so
 * the cache never holds an unsaved placement. A 409 `placement_warnings` is an
 * answer, not a failure: the organizer is asked to confirm. A refused or failed
 * save reloads the placements without holding back its answer, so the caller
 * can stop showing the move as soon as the server has answered. A saved one
 * makes the room proposals and the wish states of the event's terms out of
 * date: they reload, without the board waiting for them. The term travels with
 * the change, so switching the term meanwhile stores the answer for the term it
 * was made for.
 */
export function useSavePlacement(organizationId: string, eventId: string) {
  const queryClient = useQueryClient()
  const keyOf = (termId: string) => placementKeys.term(organizationId, eventId, termId)
  return useMutation({
    mutationFn: async ({
      termId,
      registrationId,
      change,
    }: PlacementSave): Promise<PlacementResult> => {
      const path = `${placementsPath(organizationId, eventId, termId)}/${registrationId}`
      try {
        const response =
          change.kind === "place"
            ? api.put(path, {
                json: {
                  roomId: change.roomId,
                  confirmWarnings: change.confirmWarnings,
                  ...(change.lock === undefined ? {} : { lock: change.lock }),
                },
              })
            : change.kind === "remove"
              ? api.delete(path)
              : api.put(`${path}/lock`, { json: { isLocked: change.isLocked } })
        return { kind: "saved", placements: termPlacementsSchema.parse(await response.json()) }
      } catch (error) {
        const refused =
          error instanceof HTTPError && error.response.status === 409
            ? placementWarningsErrorSchema.safeParse(error.data)
            : null
        if (refused?.success) {
          return {
            kind: "needs_confirmation",
            warnings: refused.data.warnings,
            reloaded: queryClient.invalidateQueries({ queryKey: keyOf(termId) }),
          }
        }
        throw error
      }
    },
    onSuccess: (result, { termId }) => {
      if (result.kind !== "saved") return
      queryClient.setQueryData(keyOf(termId), result.placements)
      void queryClient.invalidateQueries({
        queryKey: roomProposalKeys.terms(organizationId, eventId),
      })
    },
    // Not awaited: the saved placements are already in the cache, so the board
    // can show them while the reload runs.
    onError: (_error, { termId }) => {
      void queryClient.invalidateQueries({ queryKey: keyOf(termId) })
    },
  })
}
