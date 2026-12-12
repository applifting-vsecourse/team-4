import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"

import { env } from "@/config/env"
import { api, HTTPError } from "@/lib/api-client"

import {
  catalogEventSchema,
  catalogPageSchema,
  publicEventSchema,
  type CatalogFilter,
} from "@/features/public-events/api/publicEventSchemas"

export const publicEventKeys = {
  catalogList: (filter: CatalogFilter) => ["public-event", "catalog", "list", filter] as const,
  catalogPreview: ["public-event", "catalog", "preview"] as const,
  detail: (publicId: string) => ["public-event", publicId] as const,
  catalogDetail: (publicId: string) => ["public-event", publicId, "catalog"] as const,
}

const catalogEventPath = (publicId: string) =>
  `public/catalog/events/${encodeURIComponent(publicId)}`

/** Served by the API without sign-in, for published events only. */
export const catalogPhotoUrl = (publicId: string, photoId: string) =>
  `${env.VITE_API_URL}/${catalogEventPath(publicId)}/photos/${photoId}`

/**
 * The catalog detail. `null` is the unavailable state: an unpublished, a
 * missing and a malformed link look the same. Other failures stay errors.
 */
export const catalogEventQueryOptions = (publicId: string) =>
  queryOptions({
    queryKey: publicEventKeys.catalogDetail(publicId),
    queryFn: async () => {
      try {
        return catalogEventSchema.parse(await api.get(catalogEventPath(publicId)).json())
      } catch (error) {
        if (error instanceof HTTPError && error.response.status === 404) return null
        throw error
      }
    },
  })

/**
 * `null` is the unavailable state: a draft, a missing and a malformed link look
 * the same. Other failures stay errors, so they are not mistaken for it.
 */
export const publicEventQueryOptions = (publicId: string) =>
  queryOptions({
    queryKey: publicEventKeys.detail(publicId),
    queryFn: async () => {
      try {
        return publicEventSchema.parse(
          await api.get(`public/events/${encodeURIComponent(publicId)}`).json(),
        )
      } catch (error) {
        if (error instanceof HTTPError && error.response.status === 404) return null
        throw error
      }
    },
  })

const catalogSearchParams = (filter: CatalogFilter, cursor: string | null, limit?: number) => {
  const params: Record<string, string> = {}
  if (filter.q) params.q = filter.q
  if (filter.place) params.place = filter.place
  if (filter.from) params.from = filter.from
  if (filter.to) params.to = filter.to
  if (filter.open) params.open = "true"
  if (cursor) params.cursor = cursor
  if (limit) params.limit = String(limit)
  return params
}

/**
 * The public catalog: published events of all organizations, a page at a time.
 * Search and filters are applied by the server to the whole catalog, so each
 * combination is its own list. A failure stays an error, so it is never
 * mistaken for an empty catalog. The catalog follows publishing, so a stale
 * list is not kept.
 */
export const catalogListQueryOptions = (filter: CatalogFilter) =>
  infiniteQueryOptions({
    queryKey: publicEventKeys.catalogList(filter),
    queryFn: async ({ pageParam, signal }) =>
      catalogPageSchema.parse(
        await api
          .get("public/catalog/events", {
            searchParams: catalogSearchParams(filter, pageParam),
            signal,
          })
          .json(),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    staleTime: 0,
  })

/** The first events of the unfiltered catalog, for the landing preview. */
export const catalogPreviewQueryOptions = (limit: number) =>
  queryOptions({
    queryKey: [...publicEventKeys.catalogPreview, limit] as const,
    queryFn: async ({ signal }) =>
      catalogPageSchema.parse(
        await api
          .get("public/catalog/events", {
            searchParams: catalogSearchParams({}, null, limit),
            signal,
          })
          .json(),
      ).items,
    staleTime: 0,
  })
