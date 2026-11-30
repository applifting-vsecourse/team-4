import type { ReactNode } from "react"

import { LoadError } from "@/components/LoadError"
import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { WorkspacePage } from "@/components/WorkspacePage"
import { HTTPError } from "@/lib/api-client"

type EventLoadErrorProps = {
  error: unknown
  onRetry: () => void
  /** The way out of "Záznam není dostupný", to an own organization's events. */
  backAction: ReactNode
}

// A foreign and a missing event look the same (S2-03). Any other
// failure is a failed load that can be retried, never an event without terms (S2-17).
export function EventLoadError({ error, onRetry, backAction }: EventLoadErrorProps) {
  const isGone = error instanceof HTTPError && [403, 404].includes(error.response.status)

  return (
    <WorkspacePage>
      <PageHeader title="Akce a turnusy" />
      {isGone ? (
        <RecordUnavailable action={backAction} />
      ) : (
        <LoadError
          variant="page"
          title="Akci se nepodařilo načíst"
          description="Zkontrolujte připojení a zkuste to znovu."
          onRetry={onRetry}
        />
      )}
    </WorkspacePage>
  )
}
