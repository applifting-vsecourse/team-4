import type { Meta, StoryContext } from "@storybook/react-vite"
import { expect } from "storybook/test"

import { ScreenPreview } from "@/screens/ScreenPreview"

import { accommodationHandlers } from "@/features/accommodation/fixtures/handlers"
import { placementHandlers } from "@/features/accommodation/fixtures/placementHandlers"
import { publicationHandlers } from "@/features/accommodation/fixtures/publication"
import { authHandlers } from "@/features/auth/fixtures/handlers"
import { OPEN_EVENT } from "@/features/events/fixtures/events"
import { eventHandlers } from "@/features/events/fixtures/handlers"
import { mealHandlers } from "@/features/meals/fixtures/handlers"
import { organizationHandlers } from "@/features/organizations/fixtures/handlers"
import { ORGANIZATION } from "@/features/organizations/fixtures/organizations"
import { participantHandlers } from "@/features/participant-access/fixtures/handlers"
import { paymentHandlers } from "@/features/payments/fixtures/handlers"
import { planHandlers } from "@/features/plans/fixtures/handlers"
import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import { roomHandlers } from "@/features/rooms/fixtures/handlers"
import { transportHandlers } from "@/features/transport/fixtures/handlers"

/** Shared by every screen story: the app's own router, full page, desktop. */
export const screenMeta = {
  component: ScreenPreview,
  parameters: {
    // The app's own router replaces the global one-route decorator.
    appRouter: true,
    layout: "fullscreen",
    msw: { handlers: participantHandlers.signedOut() },
  },
  globals: { viewport: { value: "desktop", isRotated: false } },
} satisfies Partial<Meta<typeof ScreenPreview>>

/** Everything an organizer's screens read, for the signed-in organizer. */
export const organizerBackend = () => [
  ...authHandlers.signedIn(),
  ...organizationHandlers.list(),
  ...eventHandlers.list(),
  ...roomHandlers.overview(),
  ...mealHandlers.overview(),
  ...transportHandlers.overview(),
  ...paymentHandlers.transactions(),
  ...paymentHandlers.import(),
  ...registrationHandlers.event(),
  ...registrationHandlers.questions(),
  ...accommodationHandlers.evaluation(),
  ...accommodationHandlers.roomProposal(),
  ...placementHandlers(),
  ...publicationHandlers(),
  ...planHandlers.event(),
]

/** URL of a page of the open summer camp. */
export const eventUrl = (page = "") =>
  `/organizations/${ORGANIZATION.id}/events/${OPEN_EVENT.id}${page}`

/** The organizer's desktop widths, as story `globals`. */
export const AT_1024 = { viewport: { value: "organizer1024", isRotated: false } }
export const AT_1024_900 = { viewport: { value: "organizer1024x900", isRotated: false } }
export const AT_1440 = { viewport: { value: "organizer1440", isRotated: false } }
export const AT_1536 = { viewport: { value: "organizer1536", isRotated: false } }
export const AT_1920 = { viewport: { value: "organizer1920", isRotated: false } }

/** Play check: the page does not scroll sideways; a dense table may scroll in its own box. */
export async function fitsTheWindow() {
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
    document.documentElement.clientWidth,
  )
}

/** Play check: the screen loaded with its fixture data, not a spinner or an error. */
export const showsHeading =
  (name: string) =>
  async ({ canvas }: Pick<StoryContext, "canvas">) => {
    await expect(await canvas.findByRole("heading", { name }, { timeout: 5000 })).toBeVisible()
  }
