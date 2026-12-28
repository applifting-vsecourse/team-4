import { IconHistory } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import { type RegistrationChange } from "@/features/registrations/api/registrationChangeSchemas"
import { RegistrationHistory } from "@/features/registrations/components/RegistrationHistory/RegistrationHistory"
import { historyEntryOf } from "@/features/registrations/lib/changeSummary"

export function RegistrationChangeHistoryCard({
  changes,
  shouldShowEmpty = false,
}: {
  changes: RegistrationChange[]
  shouldShowEmpty?: boolean
}) {
  if (!changes.length && !shouldShowEmpty) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Historie změn</CardTitle>
      </CardHeader>
      <CardContent>
        {changes.length ? (
          <RegistrationHistory entries={changes.map(historyEntryOf)} />
        ) : (
          <EmptyState
            icon={IconHistory}
            title="Přihláška zatím nebyla změněna"
          />
        )}
      </CardContent>
    </Card>
  )
}
