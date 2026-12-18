import { Badge } from "@/components/ui/badge"

import type { WishState } from "@/features/accommodation/api/roomProposalSchemas"
import { wishStateBadge } from "@/features/accommodation/lib/roomProposalView"

export function WishStateBadge({
  state,
  attribute,
}: {
  state: WishState
  attribute?: string | null
}) {
  const badge = wishStateBadge(state, attribute)
  return <Badge variant={badge.variant}>{badge.label}</Badge>
}
