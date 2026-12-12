import { FormError } from "@/components/FormError"
import { Button } from "@/components/ui/button"

import { type StatementImport } from "@/features/payments/api/paymentSchemas"
import { StatementImportResult } from "@/features/payments/components/StatementImportResult"

type StatementImportFeedbackProps = {
  result?: StatementImport
  /** Transactions still waiting for a pair; undefined while they load or fail. */
  unmatchedCount?: number
  /** Why the statement was refused, by the file check or by the server. */
  error: string | null
  onShowUnmatched: () => void
}

// The outcome of the last bank statement import, with the way to what is left to pair.
export function StatementImportFeedback({
  result,
  unmatchedCount,
  error,
  onShowUnmatched,
}: StatementImportFeedbackProps) {
  return (
    <>
      {result ? (
        <div className="mt-4 space-y-3">
          <StatementImportResult result={result} />
          {unmatchedCount !== undefined && unmatchedCount > 0 ? (
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={onShowUnmatched}
            >
              Zobrazit {unmatchedCount} nespárovaných transakcí
            </Button>
          ) : unmatchedCount !== undefined ? (
            <p
              role="status"
              className="text-sm text-muted-foreground"
            >
              Import byl dokončen. Nečekají žádné nespárované transakce.
            </p>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <div className="mt-3">
          <FormError
            title="Výpis nebyl naimportován"
            message={error}
          />
        </div>
      ) : null}
    </>
  )
}
