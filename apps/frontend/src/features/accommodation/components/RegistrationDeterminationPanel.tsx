import { useState } from "react"
import { IconEdit, IconPlus } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"

import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { LoadError } from "@/components/LoadError"
import { Button } from "@/components/ui/button"
import { formatPragueDateTime } from "@/lib/date"

import { registrationAccommodationQueryOptions } from "@/features/accommodation/api/evaluationQueryOptions"
import { DeterminationDialog } from "@/features/accommodation/components/DeterminationDialog"
import { useAttributeLabels } from "@/features/accommodation/hooks/useAttributeLabels"

type RegistrationDeterminationPanelProps = {
  organizationId: string
  eventId: string
  registrationId: string
  /** E.g. "Alex Šimek". */
  person: string
  /** Reloaded after a determination, e.g. the detail with its accommodation notice. */
  invalidate: readonly unknown[]
}

// The organizer's determination of the accommodation (spec v4 §4), valid for
// every term, and the way to make or change it.
// Without a hard attribute nobody needs one, so nothing is shown.
export function RegistrationDeterminationPanel({
  organizationId,
  eventId,
  registrationId,
  person,
  invalidate,
}: RegistrationDeterminationPanelProps) {
  const labels = useAttributeLabels(organizationId, eventId)
  const accommodation = useQuery(
    registrationAccommodationQueryOptions(organizationId, eventId, registrationId),
  )
  const [isOpen, setIsOpen] = useState(false)

  if (accommodation.isPending) return null
  if (accommodation.isError) {
    return (
      <LoadError
        title="Určení ubytování se nepodařilo načíst"
        isRetrying={accommodation.isFetching}
        onRetry={() => accommodation.refetch()}
      />
    )
  }
  const { hardAttribute, determination, answer } = accommodation.data
  const isNeeded = accommodation.data.needsDetermination
  if (!hardAttribute) return null
  const valid = determination?.isValid ? determination : null
  if (!valid && !isNeeded) return null

  return (
    <div className="space-y-3">
      {valid ? (
        <DefinitionList layout="stacked">
          <DefinitionRow label="Ubytovat jako">
            {labels.value(hardAttribute.attribute, valid.value)}, všechny termíny
          </DefinitionRow>
          <DefinitionRow label="Důvod určení">{valid.reason}</DefinitionRow>
          <DefinitionRow label="Určil(a)">
            {valid.createdBy.name}, {formatPragueDateTime(valid.createdAt)}
          </DefinitionRow>
        </DefinitionList>
      ) : null}
      <div className="flex justify-end">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setIsOpen(true)}
        >
          {valid ? <IconEdit /> : <IconPlus />}
          {valid ? "Změnit určení" : "Určit ubytování"}
        </Button>
      </div>
      {isOpen ? (
        <DeterminationDialog
          organizationId={organizationId}
          eventId={eventId}
          hardAttribute={hardAttribute}
          target={{ registrationId, person, answer, current: valid?.value ?? null }}
          onClose={() => setIsOpen(false)}
          invalidate={invalidate}
        />
      ) : null}
    </div>
  )
}
