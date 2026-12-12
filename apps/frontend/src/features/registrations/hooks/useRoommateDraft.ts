import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import {
  organizerRoommateWishesQueryOptions,
  roommateWishesQueryOptions,
} from "@/features/registrations/api/roommateWishQueryOptions"
import { type ChangeTarget } from "@/features/registrations/hooks/useRegistrationChange"

// The roommate wishes picked in the editor next to the saved ones; only a
// registration with a confirmed term can change them.
export function useRoommateDraft(
  target: ChangeTarget,
  registrationId: string,
  canEditRoommates: boolean,
) {
  const ownRoommateQuery = useQuery({
    ...roommateWishesQueryOptions(registrationId),
    enabled: target.kind === "own" && canEditRoommates,
  })
  const organizerRoommateQuery = useQuery({
    ...organizerRoommateWishesQueryOptions(
      target.kind === "managed" ? target.organizationId : "",
      target.kind === "managed" ? target.eventId : "",
      registrationId,
    ),
    enabled: target.kind === "managed" && canEditRoommates,
  })
  const { data } = target.kind === "own" ? ownRoommateQuery : organizerRoommateQuery
  const [roommateIds, setRoommateIds] = useState<string[]>()
  const savedRoommateIds = data?.wishes.map((person) => person.registrationId) ?? []
  const selectedRoommateIds = roommateIds ?? savedRoommateIds
  const hasRoommateChanges =
    data !== undefined &&
    (savedRoommateIds.length !== selectedRoommateIds.length ||
      savedRoommateIds.some((id) => !selectedRoommateIds.includes(id)))
  const originalRoommates = data?.wishes ?? []
  const proposedRoommates = data
    ? [...data.wishes, ...data.candidates]
        .filter(
          (person, index, list) =>
            list.findIndex((other) => other.registrationId === person.registrationId) === index,
        )
        .filter((person) => selectedRoommateIds.includes(person.registrationId))
    : []

  return {
    savedRoommateIds,
    selectedRoommateIds,
    setRoommateIds,
    hasRoommateChanges,
    originalRoommates,
    proposedRoommates,
  }
}
