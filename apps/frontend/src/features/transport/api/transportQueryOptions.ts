import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { eventTransportSchema } from "@/features/transport/api/transportSchemas"

export const transportKeys = {
  all: () => ["transport"] as const,
  event: (organizationId: string, eventId: string) =>
    [...transportKeys.all(), organizationId, eventId] as const,
}

/** Every term's journeys at once; opening the page always reloads them. */
export const eventTransportQueryOptions = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: transportKeys.event(organizationId, eventId),
    queryFn: async () =>
      eventTransportSchema.parse(
        await api.get(`organizations/${organizationId}/events/${eventId}/transport`).json(),
      ),
  })
