import { SECTIONS } from "@/app/routes"

import { type RegistrationChange } from "@/features/registrations/api/registrationChangeSchemas"
import { RegistrationHistory } from "@/features/registrations/components/RegistrationHistory/RegistrationHistory"
import { historyEntryOf } from "@/features/registrations/lib/changeSummary"

type HistoryTabProps = {
  /** Newest first. */
  changes: RegistrationChange[]
  /** The change a link points at, opened. */
  openId: string | undefined
}

export function HistoryTab({ changes, openId }: HistoryTabProps) {
  return (
    <section
      id={SECTIONS.changeRequests}
      className="scroll-mt-20 space-y-3 rounded-xl bg-card p-4 text-card-foreground shadow-sm md:p-6"
    >
      <h2 className="text-lg font-semibold">Historie změn ({changes.length})</h2>
      {changes.length > 0 ? (
        <RegistrationHistory
          entries={changes.map(historyEntryOf)}
          compact
          openId={openId}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Zatím tu nejsou žádné změny.</p>
      )}
    </section>
  )
}
