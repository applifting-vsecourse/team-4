import { ROUTES, SECTIONS } from "@/app/routes"

export const PRIMARY_LINKS = [
  { to: ROUTES.catalog, label: "Katalog akcí" },
  { to: ROUTES.forParticipants, label: "Pro účastníky" },
  { to: ROUTES.forOrganizers, label: "Pro organizátory" },
  { to: ROUTES.home, hash: SECTIONS.pricing, label: "Ceník" },
] as const

export const ACCESS_LINKS = [
  { to: ROUTES.myRegistrations, label: "Moje přihlášky" },
  { to: ROUTES.organizations, label: "Správa akcí" },
] as const

export type HeaderLink = (typeof PRIMARY_LINKS)[number] | (typeof ACCESS_LINKS)[number]
