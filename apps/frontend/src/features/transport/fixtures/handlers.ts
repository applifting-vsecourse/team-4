import { http, HttpResponse } from "msw"

import { env } from "@/config/env"

import type { EventTransport } from "@/features/transport/api/transportSchemas"
import { EVENT_TRANSPORT } from "@/features/transport/fixtures/transport"

// MSW handlers for Správa akce → Doprava. Install with `msw.use(...)` in a
// story's `beforeEach`.

const TRANSPORT = `${env.VITE_API_URL}/organizations/:organizationId/events/:eventId/transport`

export const transportHandlers = {
  overview: (transport: EventTransport = EVENT_TRANSPORT) => [
    http.get(TRANSPORT, () => HttpResponse.json(transport)),
  ],
}
