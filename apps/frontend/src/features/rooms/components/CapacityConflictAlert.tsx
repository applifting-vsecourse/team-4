import { FormError } from "@/components/FormError"

export type CapacityConflict = {
  termLabel: string
  proposedCapacity: number
  confirmedParticipants: number
  /** Absent is too few beds. */
  reason?: "capacity" | "incompatible_rooms"
}

const conflictText = ({
  termLabel,
  proposedCapacity,
  confirmedParticipants,
  reason,
}: CapacityConflict) =>
  reason === "incompatible_rooms"
    ? `${termLabel} (podle pravidel ubytování je nelze rozdělit do pokojů)`
    : `${termLabel} (nová kapacita ${proposedCapacity}, potvrzeno ${confirmedParticipants})`

/** The terms that would make a proposed room change invalid, and why (#560). */
export const capacityConflictMessage = (conflicts: CapacityConflict[]) =>
  conflicts.every((conflict) => conflict.reason !== "incompatible_rooms")
    ? `Kapacita by klesla pod počet potvrzených účastníků: ${conflicts.map(conflictText).join("; ")}`
    : `Potvrzení účastníci by se po změně do pokojů nevešli: ${conflicts.map(conflictText).join("; ")}`

// A change after which the confirmed participants of a term would not fit its
// rooms is not saved (F11-1, #560). Design only: the affected terms are passed in.
export function CapacityConflictAlert({ conflicts }: { conflicts: CapacityConflict[] }) {
  return (
    <FormError
      title="Změnu nelze uložit"
      message={capacityConflictMessage(conflicts)}
    />
  )
}
