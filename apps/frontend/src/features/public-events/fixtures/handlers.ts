import { http, HttpResponse } from "msw"

import { env } from "@/config/env"

import type {
  CatalogEvent,
  CatalogItem,
  PublicEvent,
} from "@/features/public-events/api/publicEventSchemas"
import { pageOfCatalog } from "@/features/public-events/fixtures/catalogServer"
import letniTaborImage from "@/features/public-events/fixtures/images/letni-tabor.jpg"
import {
  CATALOG_EVENT,
  CATALOG_LIST,
  PUBLIC_EVENT,
} from "@/features/public-events/fixtures/publicEvent"

// MSW handlers for the public event pages. Install with `msw.use(...)` in a
// story's `beforeEach`.

const DETAIL = `${env.VITE_API_URL}/public/events/:publicId`
const CATALOG_DETAIL = `${env.VITE_API_URL}/public/catalog/events/:publicId`

const CATALOG_LIST_URL = `${env.VITE_API_URL}/public/catalog/events`

const NOT_AVAILABLE = { statusCode: 404, message: "Záznam není dostupný" }

const catalogPhoto = http.get(`${CATALOG_LIST_URL}/:publicId/photos/:photoId`, async () => {
  const image = await (await fetch(letniTaborImage)).arrayBuffer()
  return new HttpResponse(image, { headers: { "Content-Type": "image/jpeg" } })
})

const catalogPagesOf = (items: CatalogItem[]) => [
  http.get(CATALOG_LIST_URL, ({ request }) =>
    HttpResponse.json(pageOfCatalog(items, new URL(request.url).searchParams)),
  ),
  catalogPhoto,
]

const FAILED = () => HttpResponse.json({ statusCode: 500 }, { status: 500 })

export const publicEventHandlers = {
  /** The public catalog and the photos of its cards; the server filters and pages it. */
  catalogList: () => catalogPagesOf(CATALOG_LIST),
  /** Only the first `count` events of the catalog. */
  catalogListOf: (count: number) => catalogPagesOf(CATALOG_LIST.slice(0, count)),
  /** Any list of events, for a catalog longer than a page. */
  catalogPages: catalogPagesOf,
  catalogListEmpty: () => catalogPagesOf([]),
  catalogListFailed: () => [http.get(CATALOG_LIST_URL, FAILED)],
  /** The first load fails, a retry gets the whole catalog. */
  catalogListFailedOnce: () => [
    http.get(CATALOG_LIST_URL, FAILED, { once: true }),
    ...catalogPagesOf(CATALOG_LIST),
  ],
  /** The first page loads; the page after it fails once, then loads. */
  catalogNextPageFailedOnce: (items: CatalogItem[]) => {
    let hasFailed = false
    return [
      http.get(CATALOG_LIST_URL, ({ request }) => {
        if (!hasFailed && new URL(request.url).searchParams.has("cursor")) {
          hasFailed = true
          return FAILED()
        }
        return HttpResponse.json(pageOfCatalog(items, new URL(request.url).searchParams))
      }),
      catalogPhoto,
    ]
  },
  detail: (event: PublicEvent = PUBLIC_EVENT) => [http.get(DETAIL, () => HttpResponse.json(event))],
  /** The catalog detail and its photos. */
  catalogDetail: (event: CatalogEvent = CATALOG_EVENT) => [
    http.get(CATALOG_DETAIL, () => HttpResponse.json(event)),
    http.get(`${CATALOG_DETAIL}/photos/:photoId`, async () => {
      const image = await (await fetch(letniTaborImage)).arrayBuffer()
      return new HttpResponse(image, { headers: { "Content-Type": "image/jpeg" } })
    }),
  ],
  /** Unpublished, unknown and malformed links answer alike. */
  catalogUnavailable: () => [
    http.get(CATALOG_DETAIL, () => HttpResponse.json(NOT_AVAILABLE, { status: 404 })),
  ],
  catalogFailed: () => [
    http.get(CATALOG_DETAIL, () => HttpResponse.json({ statusCode: 500 }, { status: 500 })),
  ],
}
