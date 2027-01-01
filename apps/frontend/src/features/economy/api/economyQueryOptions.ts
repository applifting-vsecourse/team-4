import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { eventEconomySchema } from "@/features/economy/api/economySchemas"

export const economyKeys = {
  event: (organizationId: string, eventId: string) => ["economy", organizationId, eventId] as const,
}

export const economyPath = (organizationId: string, eventId: string) =>
  `organizations/${organizationId}/events/${eventId}`

/** Income against the paid expenses of one event. */
export const economyQueryOptions = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: economyKeys.event(organizationId, eventId),
    queryFn: async () =>
      eventEconomySchema.parse(
        await api.get(`${economyPath(organizationId, eventId)}/economy`).json(),
      ),
  })
