export const eventRegistrationPath = (
  organizationId: string,
  eventId: string,
  registrationId: string,
) => `organizations/${organizationId}/events/${eventId}/registrations/${registrationId}`
