export const ROUTES = {
  home: "/",
  forOrganizers: "/for-organizers",
  forParticipants: "/for-participants",
  organizations: "/organizations",
  newOrganization: "/organizations/new",
  organization: "/organizations/$organizationId",
  organizationSettings: "/organizations/$organizationId/settings",
  planPurchase: "/organizations/$organizationId/settings/purchases/$purchaseId",
  newEvent: "/organizations/$organizationId/events/new",
  event: "/organizations/$organizationId/events/$eventId",
  eventSettings: "/organizations/$organizationId/events/$eventId/settings",
  eventProgramme: "/organizations/$organizationId/events/$eventId/programme",
  eventRooms: "/organizations/$organizationId/events/$eventId/rooms",
  eventMeals: "/organizations/$organizationId/events/$eventId/meals",
  eventTransport: "/organizations/$organizationId/events/$eventId/transport",
  eventPayments: "/organizations/$organizationId/events/$eventId/payments",
  eventEconomy: "/organizations/$organizationId/events/$eventId/economy",
  eventRegistrations: "/organizations/$organizationId/events/$eventId/registrations",
  registration: "/organizations/$organizationId/events/$eventId/registrations/$registrationId",
  registrationEdit:
    "/organizations/$organizationId/events/$eventId/registrations/$registrationId/edit",
  editEvent: "/organizations/$organizationId/events/$eventId/edit",
  catalog: "/events",
  publicEvent: "/e/$publicId",
  publicRegistration: "/e/$publicId/registration",
  myRegistrations: "/my-registrations",
  myRegistration: "/my-registrations/$registrationId",
  myRegistrationEdit: "/my-registrations/$registrationId/edit",
  myProfile: "/my-profile",
  myNotifications: "/my-notifications",
  qrPayment: "/platba/$token",
  login: "/login",
  signup: "/signup",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  designSystem: "/design-system",
} as const

/** Sections a link can land on with the router's `hash`; the page gives the section this `id`. */
export const SECTIONS = {
  /** Ceník on the public landing page. */
  pricing: "cenik",
  /** Participant's term states in their registration detail. */
  registrationTerms: "terminy",
  /** Resolved change requests heading in the participant registration detail. */
  changeRequests: "zadosti-o-zmenu",
  /** Organizer's questions in the event registration form. */
  registrationQuestions: "registration-questions-heading",
  /** Strava row of the organizer's registration detail, Potřeby. */
  registrationDiet: "strava",
  /** Platba card of the organizer's registration detail. */
  registrationPayments: "platby",
  /** Platba card of the participant's registration detail. */
  payment: "platba",
  /** Přijaté platby of the participant's registration detail. */
  receivedPayments: "prijate-platby",
  /** Parts of the participant's registration edit form, reached from its links. */
  changeContact: "osobni-udaje",
  changeQuestions: "otazky",
  changeTerms: "zmena-terminu",
  changeAccommodation: "ubytovani",
  changeNeeds: "doprava-strava-zdravi",
} as const
