import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { eventRegistrationPath } from "@/lib/registrationApiPaths"

import {
  changeFormSchema,
  eventPaymentsSchema,
  eventToDoSchema,
  registrationDetailSchema,
  registrationEmailListSchema,
  registrationListSchema,
  type RegistrationFilter,
} from "@/features/registrations/api/eventRegistrationSchemas"
import { registrationChangeListSchema } from "@/features/registrations/api/registrationChangeSchemas"

// Everything under `event(...)` belongs to one event. A payment recorded in the
// detail invalidates that key, which reloads the list and detail.
export const eventRegistrationKeys = {
  event: (organizationId: string, eventId: string) =>
    ["event-registrations", organizationId, eventId] as const,
  list: (organizationId: string, eventId: string, filter: RegistrationFilter) =>
    [...eventRegistrationKeys.event(organizationId, eventId), "list", filter] as const,
  detail: (organizationId: string, eventId: string, registrationId: string) =>
    [...eventRegistrationKeys.event(organizationId, eventId), "detail", registrationId] as const,
  payments: (organizationId: string, eventId: string) =>
    [...eventRegistrationKeys.event(organizationId, eventId), "payments"] as const,
  toDo: (organizationId: string, eventId: string) =>
    [...eventRegistrationKeys.event(organizationId, eventId), "to-do"] as const,
}

const registrationsPath = (organizationId: string, eventId: string) =>
  `organizations/${organizationId}/events/${eventId}/registrations`

export const eventRegistrationsQueryOptions = (
  organizationId: string,
  eventId: string,
  filter: RegistrationFilter,
) => {
  // Name/email search runs against the loaded rows; only supported filters go
  // to the API and into its cache key.
  // `owing` combines unpaid and partial registrations, so the view filters it locally.
  const apiFilter = {
    termId: filter.termId,
    status: filter.status,
    payment: filter.payment === "owing" ? undefined : filter.payment,
  }
  return queryOptions({
    queryKey: eventRegistrationKeys.list(organizationId, eventId, apiFilter),
    queryFn: async () => {
      const searchParams = Object.fromEntries(
        Object.entries(apiFilter).filter((entry): entry is [string, string] => Boolean(entry[1])),
      )
      return registrationListSchema.parse(
        await api.get(registrationsPath(organizationId, eventId), { searchParams }).json(),
      )
    },
  })
}

export const eventRegistrationQueryOptions = (
  organizationId: string,
  eventId: string,
  registrationId: string,
) =>
  queryOptions({
    queryKey: eventRegistrationKeys.detail(organizationId, eventId, registrationId),
    queryFn: async () =>
      registrationDetailSchema.parse(
        await api.get(eventRegistrationPath(organizationId, eventId, registrationId)).json(),
      ),
  })

/** The organizer's edit form of one registration; reloaded with the detail. */
export const changeFormQueryOptions = (
  organizationId: string,
  eventId: string,
  registrationId: string,
) =>
  queryOptions({
    queryKey: [
      ...eventRegistrationKeys.detail(organizationId, eventId, registrationId),
      "change-form",
    ] as const,
    queryFn: async () =>
      changeFormSchema.parse(
        await api
          .get(`${registrationsPath(organizationId, eventId)}/${registrationId}/change-form`)
          .json(),
      ),
  })

const eventPath = (organizationId: string, eventId: string) =>
  `organizations/${organizationId}/events/${eventId}`

/** Requests waiting for approval, oldest first. */
export const pendingChangesQueryOptions = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: [...eventRegistrationKeys.event(organizationId, eventId), "pending-changes"] as const,
    queryFn: async () =>
      registrationChangeListSchema.parse(
        await api.get(`${eventPath(organizationId, eventId)}/change-requests`).json(),
      ).changes,
  })

/** Every change of one registration, newest first. */
export const registrationChangesQueryOptions = (
  organizationId: string,
  eventId: string,
  registrationId: string,
) =>
  queryOptions({
    queryKey: [
      ...eventRegistrationKeys.event(organizationId, eventId),
      "changes",
      registrationId,
    ] as const,
    queryFn: async () =>
      registrationChangeListSchema.parse(
        await api
          .get(`${registrationsPath(organizationId, eventId)}/${registrationId}/changes`)
          .json(),
      ).changes,
  })

/**
 * Received payments and balances of the event. Under `event(...)`, so a payment
 * recorded in the detail refreshes the overview too.
 */
export const eventPaymentsQueryOptions = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: eventRegistrationKeys.payments(organizationId, eventId),
    queryFn: async () =>
      eventPaymentsSchema.parse(
        await api.get(`organizations/${organizationId}/events/${eventId}/payments`).json(),
      ),
  })

export const eventToDoQueryOptions = (organizationId: string, eventId: string) =>
  queryOptions({
    queryKey: eventRegistrationKeys.toDo(organizationId, eventId),
    queryFn: async () =>
      eventToDoSchema.parse(
        await api.get(`organizations/${organizationId}/events/${eventId}/to-do`).json(),
      ),
  })

/** The transactional e-mails of one registration, newest first. */
export const registrationEmailsQueryOptions = (
  organizationId: string,
  eventId: string,
  registrationId: string,
) =>
  queryOptions({
    queryKey: [
      ...eventRegistrationKeys.event(organizationId, eventId),
      "emails",
      registrationId,
    ] as const,
    queryFn: async () =>
      registrationEmailListSchema.parse(
        await api
          .get(`${registrationsPath(organizationId, eventId)}/${registrationId}/emails`)
          .json(),
      ).emails,
  })
