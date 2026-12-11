import { LoadError } from "@/components/LoadError"
import { Button } from "@/components/ui/button"

type EventCatalogMoreProps = {
  onLoadMore: () => void
  isLoading: boolean
  /** The next page could not be loaded; the events shown stay. */
  isFailed: boolean
}

// The way on to the next page of the catalog. A failure sits under the events
// already shown, so they are neither lost nor mistaken for the whole catalog.
export function EventCatalogMore({ onLoadMore, isLoading, isFailed }: EventCatalogMoreProps) {
  if (isFailed && !isLoading) {
    return (
      <LoadError
        title="Další akce se nepodařilo načíst"
        onRetry={onLoadMore}
      />
    )
  }

  return (
    <div className="flex justify-center">
      <Button
        variant="outline"
        onClick={onLoadMore}
        disabled={isLoading}
      >
        {isLoading ? "Načítání…" : "Zobrazit další akce"}
      </Button>
    </div>
  )
}
