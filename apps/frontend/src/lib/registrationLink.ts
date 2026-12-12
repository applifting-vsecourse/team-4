export type RegistrationLink = {
  organizationId: string
  eventId: string
  registrationId: string
  /** The section of the detail to open at (`SECTIONS`); the top without one. */
  section?: string
}

/** Router `params` and `hash` of a link to one registration's detail. */
export const toRegistrationLink = ({ section, ...params }: RegistrationLink) => ({
  params,
  ...(section ? { hash: section } : {}),
})
