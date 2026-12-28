import { IconLock } from "@tabler/icons-react"

import { personChangeText } from "@/features/accommodation/components/RoomProposalSection/lib/proposalText"
import { ProposalValueBadge } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/ProposalValueBadge"
import type { ProposalPerson as Person } from "@/features/accommodation/lib/roomProposalView"

type ProposalPersonProps = {
  person: Person
  hardAttribute: string | null
  /** The proposal is not applied yet: what it would change is shown. */
  showPendingChanges: boolean
}

export function ProposalPerson({
  person,
  hardAttribute,
  showPendingChanges: shouldShowPendingChanges,
}: ProposalPersonProps) {
  const change = shouldShowPendingChanges ? personChangeText(person) : null
  return (
    <>
      <span className="inline-flex min-w-0 items-center gap-1 break-words">
        {person.isLocked ? (
          <IconLock
            className="size-3.5 shrink-0"
            aria-label="Zamčené umístění"
          />
        ) : null}
        {person.name}
      </span>
      <ProposalValueBadge
        attribute={hardAttribute}
        value={person.value}
      />
      {change ? <span className="text-sm text-muted-foreground">{change}</span> : null}
    </>
  )
}
