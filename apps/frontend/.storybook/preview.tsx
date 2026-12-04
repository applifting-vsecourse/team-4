import type { Preview } from "@storybook/react-vite"
import { mswLoader } from "msw-storybook-addon/csf3"
import { setupWorker } from "msw/browser"

import "@/styles/global.css"

import { env } from "@/config/env"

import { withQueryClient, withRouter, withTheme } from "./decorators"
import { isApiRequest } from "./storybook-config"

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
      return worker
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
        // The organizer's wide desktops (S5-T07).
        organizer1440: { name: "Organizer 1440", styles: { width: "1440px", height: "900px" } },
        // The narrowest wide desktop (Tailwind `2xl`), where wide layouts are tightest.
        organizer1536: { name: "Organizer 1536", styles: { width: "1536px", height: "900px" } },
        organizer1920: { name: "Organizer 1920", styles: { width: "1920px", height: "900px" } },
        // Public and participant screens are designed at 360 px first (DESIGN.md).
        mobile: { name: "Mobile 360", styles: { width: "360px", height: "740px" } },
      },
    },
    options: {
      // Real screens first, by access area; designs the app lacks come last.
      storySort: {
        order: [
          "Screens",
          ["Public", "Participant", "Organization", "Event", "Dev"],
          "Not implemented",
        ],
      },
    },
  },
}

export default preview
