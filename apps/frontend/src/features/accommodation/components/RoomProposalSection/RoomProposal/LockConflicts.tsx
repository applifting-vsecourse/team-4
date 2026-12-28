import { IconLock } from "@tabler/icons-react"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { ProposalValueBadge } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/ProposalValueBadge"
import type { RoomProposalLayout } from "@/features/accommodation/lib/roomProposalView"

// Spec §6: listed apart from the unplaced; applying a proposal never changes the lock.
export function LockConflicts({
  layout,
  hardAttribute,
}: {
  layout: RoomProposalLayout
  hardAttribute: string | null
}) {
  return (
    <section
      aria-labelledby="room-proposal-conflicts-heading"
      className="space-y-2"
    >
      <h3
        id="room-proposal-conflicts-heading"
        className="text-sm font-medium"
      >
        Konflikty zámků
      </h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Účastník</TableHead>
            <TableHead>Konflikt</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {layout.lockConflicts.map((conflict) => (
            <TableRow key={conflict.id}>
              <TableCell className="whitespace-normal">
                <span className="inline-flex items-center gap-1">
                  <IconLock
                    className="size-3.5 shrink-0"
                    aria-label="Zamčené umístění"
                  />
                  {conflict.name}
                  <ProposalValueBadge
                    attribute={hardAttribute}
                    value={conflict.value}
                  />
                </span>
              </TableCell>
              <TableCell className="whitespace-normal">
                Zámek do nedostupného pokoje {conflict.room}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
