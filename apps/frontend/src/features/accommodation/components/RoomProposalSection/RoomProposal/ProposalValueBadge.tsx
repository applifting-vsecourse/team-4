import { Badge } from "@/components/ui/badge"

import { useShownLabels } from "@/features/accommodation/lib/attributeLabelsContext"

type ProposalValueBadgeProps = { attribute: string | null; value: string | null }

export function ProposalValueBadge({ attribute, value }: ProposalValueBadgeProps) {
  const labels = useShownLabels()
  if (!attribute) return null
  return (
    <Badge variant="outline">
      {value === null ? "Bez určující hodnoty" : labels.value(attribute, value)}
    </Badge>
  )
}
