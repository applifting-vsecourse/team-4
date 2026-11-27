import type { Preview } from "@storybook/react-vite"
import { delay, http, type RequestHandler } from "msw"
import { mswLoader } from "msw-storybook-addon/csf3"
import { setupWorker, type SetupWorker } from "msw/browser"
import { configure } from "storybook/test"

import "@/styles/global.css"

import { env } from "@/config/env"

import { withQueryClient, withRouter, withTheme } from "./decorators"
import { isApiRequest } from "./storybook-config"

// Every API response arrives a little late, as from a real server, so a
// story that reads the screen before a request or reload finishes fails on
// every run instead of now and then on a busy CI runner. Read such results
// with `findBy…` or `waitFor`. `VITE_STORY_API_DELAY_MS=0` turns it off.
const API_DELAY_MS = Number(import.meta.env.VITE_STORY_API_DELAY_MS ?? 300)

// Waits, then answers nothing, so MSW goes on to the story's own handler.
const lateApi = http.all("*", async ({ request }) => {
  if (isApiRequest(request.url, env.VITE_API_URL)) await delay(API_DELAY_MS)
})

/**
 * Keeps `lateApi` first, once, in front of the handlers a story adds:
 * `use()` puts new handlers in front of the others.
 */
const keepApiLate = (worker: SetupWorker): SetupWorker => {
  if (API_DELAY_MS <= 0) return worker
  const use = worker.use.bind(worker)
  const reset = worker.resetHandlers.bind(worker)
  let added: RequestHandler[] = []
  worker.use = (...handlers) => {
    added = [...(handlers as RequestHandler[]), ...added]
    reset()
    use(lateApi, ...added)
  }
  worker.resetHandlers = (...next) => {
    added = []
    reset(...next)
    use(lateApi)
  }
  use(lateApi)
  return worker
}

// `findBy…` and `waitFor` give a page several delayed requests in a row
// before they fail; a `getBy…` that should have waited still fails at once.
configure({ asyncUtilTimeout: 5000 })

const preview: Preview = {
  // The first decorator is the innermost: theme → query client → router.
  decorators: [withTheme, withQueryClient, withRouter],
  // Every story starts like a fresh tab: no form draft (sessionStorage) and no
  // remembered organization (localStorage) left over from the previous story.
  beforeEach: () => {
    sessionStorage.clear()
    localStorage.clear()
  },
  // Starts the MSW worker; stories add handlers with `msw.use()` in `beforeEach`.
  // An API request without a handler fails instead of reaching the running
  // dev backend, so a story renders the same locally and in CI.
  loaders: [
    mswLoader(async () => {
      const worker = setupWorker()
      await worker.start({
        quiet: true,
        onUnhandledFrame: ({ frame, defaults }) => {
          const { request } = frame.data as { request?: Request }
          if (request && isApiRequest(request.url, env.VITE_API_URL)) defaults.error()
        },
      })
      return keepApiLate(worker)
    }),
  ],
  globalTypes: {
    theme: {
      description: "Colour theme",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "light" },
  parameters: {
    // Accessibility violations fail the story test.
    a11y: { test: "error" },
    viewport: {
      options: {
        desktop: { name: "Desktop", styles: { width: "1280px", height: "800px" } },
        organizer1024: { name: "Organizer 1024", styles: { width: "1024px", height: "800px" } },
        organizer1024x900: {
          name: "Organizer 1024 × 900",
          styles: { width: "1024px", height: "900px" },
        },
        organizer1024x560: {
          name: "Organizer 1024 × 560",
          styles: { width: "1024px", height: "560px" },
        },
        // The organizer's wide desktops (S5-T07).
        organizer1440: { name: "Organizer 1440", styles: { width: "1440px", height: "900px" } },
        // The narrowest wide desktop (Tailwind `2xl`), where wide layouts are tightest.
        organizer1536: { name: "Organizer 1536", styles: { width: "1536px", height: "900px" } },
        organizer1920: { name: "Organizer 1920", styles: { width: "1920px", height: "900px" } },
        // Public and participant screens are designed at 360 px first (DESIGN.md).
        mobile: { name: "Mobile 360", styles: { width: "360px", height: "740px" } },
        mobile360x520: { name: "Mobile 360 × 520", styles: { width: "360px", height: "520px" } },
        mobile390: { name: "Mobile 390", styles: { width: "390px", height: "844px" } },
        mobile430: { name: "Mobile 430", styles: { width: "430px", height: "932px" } },
      },
    },
    options: {
      // Tokens and the kit, shared components, screens by access area, brand
      // directions (S5-T03).
      storySort: {
        order: [
          "Foundations",
          "Components",
          "Screens",
          ["Public", "Participant", "Organization", "Event"],
          "Brand",
        ],
      },
    },
  },
}

export default preview
