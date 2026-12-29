import type { ReactNode } from "react"

import { LoadError } from "@/components/LoadError"
import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { WorkspacePage } from "@/components/WorkspacePage"
import { HTTPError } from "@/lib/api-client"

type PlanLoadErrorProps = {
  title: string
  error: unknown
  onRetry: () => void
  /** The way out of "Záznam není dostupný". */
  backAction: ReactNode
}

// A foreign and a missing organization or purchase look the same. Any other
// failure is a failed load to retry, never Free or a finished payment.
export function PlanLoadError({ title, error, onRetry, backAction }: PlanLoadErrorProps) {
  const isGone = error instanceof HTTPError && [403, 404].includes(error.response.status)

  return (
    <WorkspacePage width="form">
      <PageHeader title={title} />
      {isGone ? (
        <RecordUnavailable action={backAction} />
      ) : (
        <LoadError
          variant="page"
          title="Tarif se nepodařilo načíst"
          description="Zkontrolujte připojení a zkuste to znovu."
          onRetry={onRetry}
        />
      )}
    </WorkspacePage>
  )
}
