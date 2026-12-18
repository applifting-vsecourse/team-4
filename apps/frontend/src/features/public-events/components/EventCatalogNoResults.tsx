import { IconX, IconZoomCancel } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { Button } from "@/components/ui/button"

/** Events exist, but the search and filters match none of them. */
export function EventCatalogNoResults({ onClear }: { onClear: () => void }) {
  return (
    <EmptyState
      icon={IconZoomCancel}
      title="Hledání a filtrům neodpovídá žádná akce"
      action={
        <Button onClick={onClear}>
          <IconX />
          Zrušit filtry
        </Button>
      }
    />
  )
}
