import { RoomProposalSectionContent } from "@/features/accommodation/components/RoomProposalSection/RoomProposalSectionContent"
import { useAttributeLabels } from "@/features/accommodation/hooks/useAttributeLabels"
import { AttributeLabelsContext } from "@/features/accommodation/lib/attributeLabelsContext"

type Term = { id: string; label: string; startDate: string; endDate: string }

export type RoomProposalSectionProps = {
  /** The hard attribute, e.g. "Pohlaví"; for the reason H. */
  attribute?: string | null
  organizationId: string
  eventId: string
  /** The event's terms, by start. */
  terms: Term[]
  /** The term the page's tabs selected; "" when the event has none. */
  termId: string
  /** The summary belongs above saved placements; the full view is opened separately. */
  presentation?: "summary" | "full"
  onViewProposal?: () => void
  onProposalReady?: (termId: string) => void
  canAutoOpen?: boolean
  onApplied?: () => void
}

// The room proposal of the selected term. Reading never proposes; "Navrhnout
// pokoje" queues a proposal and the term is read again until it is stored. The
// last usable proposal stays shown while a new one runs or after one fails.
// "Použít návrh" saves the shown proposal while it is current.
export function RoomProposalSection(props: RoomProposalSectionProps) {
  const labels = useAttributeLabels(props.organizationId, props.eventId)
  return (
    <AttributeLabelsContext.Provider value={labels}>
      <RoomProposalSectionContent {...props} />
    </AttributeLabelsContext.Provider>
  )
}
