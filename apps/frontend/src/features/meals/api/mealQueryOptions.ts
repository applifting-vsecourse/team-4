import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { eventRegistrationPath } from "@/lib/registrationApiPaths"
import { registrationNeedsSchema } from "@/lib/registrationNeeds"

import { mealOverviewSchema } from "@/features/meals/api/mealSchemas"

const mealRegistrationNeedsResponseSchema = z.object({ needs: registrationNeedsSchema })

export const mealKeys = {
  all: () => ["meals"] as const,
  term: (organizationId: string, eventId: string, termId: string) =>
    [...mealKeys.all(), organizationId, eventId, termId] as const,
  registrationNeeds: (organizationId: string, eventId: string, registrationId: string) =>
    [...mealKeys.all(), "registration-needs", organizationId, eventId, registrationId] as const,
}

export const mealsPath = (organizationId: string, eventId: string, termId: string) =>
  `organizations/${organizationId}/events/${eventId}/meals/${termId}`

export const mealOverviewQueryOptions = (organizationId: string, eventId: string, termId: string) =>
  queryOptions({
    queryKey: mealKeys.term(organizationId, eventId, termId),
    queryFn: async () =>
      mealOverviewSchema.parse(await api.get(mealsPath(organizationId, eventId, termId)).json()),
    // Switching the term keeps the page height until the other counts arrive.
    placeholderData: keepPreviousData,
  })

/** The diet values needed to label a participant's free-text meal note. */
export const mealRegistrationNeedsQueryOptions = (
  organizationId: string,
  eventId: string,
  registrationId: string,
) =>
  queryOptions({
    queryKey: mealKeys.registrationNeeds(organizationId, eventId, registrationId),
    queryFn: async () => {
      const response = await api
        .get(eventRegistrationPath(organizationId, eventId, registrationId))
        .json()
      return mealRegistrationNeedsResponseSchema.parse(response).needs
    },
  })
