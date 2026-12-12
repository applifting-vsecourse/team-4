import { useQuery } from "@tanstack/react-query"

import { catalogPreviewQueryOptions } from "@/features/public-events/api/publicEventQueryOptions"
import { CATALOG_PREVIEW_SIZE, toCatalogEventItem } from "@/features/public-events/lib/catalogList"

/**
 * The landing preview of the public catalog. Not suspending: the page around
 * the preview renders while it loads or fails.
 */
export function useCatalogPreview() {
  return useQuery({
    ...catalogPreviewQueryOptions(CATALOG_PREVIEW_SIZE),
    select: (items) => items.map(toCatalogEventItem),
  })
}
