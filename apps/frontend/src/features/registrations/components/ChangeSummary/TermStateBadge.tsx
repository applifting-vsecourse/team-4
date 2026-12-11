import { ParticipationBadge } from "@/components/ParticipationBadge"
import { type TermParticipation } from "@/lib/participation"

/** The term's participation on one side of the change; a dash where the term is not part of it. */
export function TermStateBadge({ state }: { state: TermParticipation | null }) {
  if (state === null) return <span className="text-muted-foreground">–</span>
  return <ParticipationBadge status={state} />
}
