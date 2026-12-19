import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { expect, waitFor, within } from "storybook/test"

import { screenMeta, showsHeading } from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { publicEventHandlers } from "@/features/public-events/fixtures/handlers"
import { CATALOG_EVENT, PUBLIC_ID } from "@/features/public-events/fixtures/publicEvent"

const meta = {
  title: "Screens/Public/PublicEventDetail",
  ...screenMeta,
  args: { url: `/e/${PUBLIC_ID}` },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

/**
 * Scrolls a screen below `target` until the floating bar shows. The router
 * scrolls to the top once the page has rendered, which on a busy machine can
 * land after the heading is found and undo a single scroll; every attempt
 * scrolls to the same place again.
 */
async function scrollUntilBarShows({ canvas }: StoryContext, target: HTMLElement) {
  await waitFor(async () => {
    target.scrollIntoView({ block: "center" })
    window.scrollBy(0, window.innerHeight)
    await expect(canvas.getByTestId("floating-registration-bar")).toBeVisible()
  })
}

async function checkFloatingRegistrationBar(context: StoryContext) {
  const { canvas, canvasElement } = context
  await canvas.findByRole("heading", { level: 1, name: CATALOG_EVENT.name }, { timeout: 5000 })
  const originalAction = canvas.getByRole("link", { name: "Vyplnit přihlášku" })
  await expect(originalAction).toBeVisible()
  await expect(canvas.queryByTestId("floating-registration-bar")).not.toBeInTheDocument()

  await scrollUntilBarShows(context, originalAction)

  const bar = canvas.getByTestId("floating-registration-bar")
  const floatingAction = within(bar).getByRole("link", { name: "Vyplnit přihlášku" })
  await expect(floatingAction).toHaveAttribute("href", `/e/${PUBLIC_ID}/registration`)
  const introPrice = canvas.getAllByText(/Kč/)[0]?.textContent
  const floatingPrice = within(bar).getByText(/Kč/).textContent
  await expect(floatingPrice).toBe(introPrice)
  const barRect = bar.getBoundingClientRect()
  const detailRect = canvasElement.querySelector("article")!.getBoundingClientRect()
  const fixedBar = canvasElement.querySelector(".public-event-registration-bar-safe-area")
  await expect(getComputedStyle(fixedBar!).position).toBe("fixed")
  await expect(barRect.left).toBe(detailRect.left)
  await expect(barRect.right).toBe(detailRect.right)
  await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(
    canvasElement.ownerDocument.documentElement.clientWidth,
  )

  floatingAction.focus({ preventScroll: true })
  originalAction.scrollIntoView({ block: "center" })
  await waitFor(async () => {
    await expect(canvas.queryByTestId("floating-registration-bar")).not.toBeInTheDocument()
  })
  await expect(canvasElement.ownerDocument.activeElement).toBe(originalAction)

  window.scrollTo(0, canvasElement.ownerDocument.documentElement.scrollHeight)
  await waitFor(async () => {
    await expect(canvas.getByTestId("floating-registration-bar")).toBeVisible()
  })
  const organizerAction = canvas.getByRole("link", { name: "akc.io pro organizátory" })
  const organizerActionBottom = organizerAction.getBoundingClientRect().bottom
  const floatingBarTop = canvas.getByTestId("floating-registration-bar").getBoundingClientRect().top
  await expect(organizerActionBottom).toBeLessThanOrEqual(floatingBarTop)
}

/** Catalog detail of a published event with open registration (F55). */
export const PublicEventDetail: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogDetail())
  },
  play: async (context) => {
    await showsHeading("Letní tábor Modrá Hora 2027")(context)
    await expect(context.canvas.getByRole("link", { name: "Vyplnit přihlášku" })).toBeVisible()
    await expect(context.canvas.queryByTestId("floating-registration-bar")).not.toBeInTheDocument()
    const header = within(context.canvasElement.querySelector("header")!)
    await expect(
      header.getByRole("link", { name: "Katalog akcí", current: "page" }),
    ).toHaveAttribute("data-variant", "navigation")
    // Two separate terms, not one stay from the first to the last date (S5-T08).
    await showsText("2 termíny")
    await expect(context.canvas.queryByText("4. 7. – 14. 8. 2027")).not.toBeInTheDocument()
  },
}

/** On a phone the terms and prices come right after the name, before the description and photos. */
export const PublicEventDetailMobile: Story = {
  ...PublicEventDetail,
  globals: { viewport: { value: "mobile", isRotated: false } },
  play: async (context) => {
    await showsHeading("Letní tábor Modrá Hora 2027")(context)
    await expect(context.canvas.getByRole("link", { name: "Vyplnit přihlášku" })).toBeVisible()
    await expect(context.canvas.queryByTestId("floating-registration-bar")).not.toBeInTheDocument()
    const terms = context.canvas.getByRole("heading", { name: "Termíny a ceny" })
    const about = context.canvas.getByRole("heading", { name: "O akci" })
    await expect(terms.compareDocumentPosition(about)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    const page = context.canvasElement.ownerDocument.documentElement
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
  },
}

/** Fixed action follows the original link and clears the final page action. */
export const FloatingRegistrationBar: Story = {
  ...PublicEventDetail,
  play: checkFloatingRegistrationBar,
}

/** The same price and action fit on a 360 px dark-mode screen at the longest supported price. */
export const FloatingRegistrationBarMobile360Dark: Story = {
  ...PublicEventDetail,
  globals: { viewport: { value: "mobile", isRotated: false }, theme: "dark" },
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.catalogDetail({
        ...CATALOG_EVENT,
        terms: CATALOG_EVENT.terms.map((term, index) => ({
          ...term,
          priceMinor: index === 0 ? 999_000_000 : 1_000_000_000,
        })),
      }),
    )
  },
  play: async (context) => {
    await checkFloatingRegistrationBar(context)
    await expect(context.canvas.getByTestId("floating-registration-bar")).toHaveTextContent(
      /od 9\s990\s000 Kč/,
    )
  },
}

/** Free terms keep the existing zero-price presentation in both locations. */
export const FreeEventFloatingRegistrationBar: Story = {
  ...PublicEventDetail,
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.catalogDetail({
        ...CATALOG_EVENT,
        terms: CATALOG_EVENT.terms.map((term) => ({ ...term, priceMinor: 0 })),
      }),
    )
  },
  play: async (context) => {
    await showsHeading(CATALOG_EVENT.name)(context)
    const originalPrice = context.canvas.getAllByText("0 Kč")[0]!
    await expect(originalPrice).toBeVisible()
    await scrollUntilBarShows(context, originalPrice)
    await expect(context.canvas.getByTestId("floating-registration-bar")).toHaveTextContent("0 Kč")
  },
}

/** Published before registration opens: the detail says so instead of the form link. */
export const RegistrationNotOpen: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.catalogDetail({ ...CATALOG_EVENT, registrationStatus: "not-open" }),
    )
  },
  play: async (context) => {
    await showsText("Registrace zatím není otevřená")
    await expect(
      context.canvas.queryByRole("link", { name: "Vyplnit přihlášku" }),
    ).not.toBeInTheDocument()
    await expect(context.canvas.queryByTestId("floating-registration-bar")).not.toBeInTheDocument()
  },
}

export const RegistrationClosed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.catalogDetail({ ...CATALOG_EVENT, registrationStatus: "closed" }),
    )
  },
  play: async (context) => {
    await showsText("Registrace je uzavřená")
    await expect(
      context.canvas.queryByRole("link", { name: "Vyplnit přihlášku" }),
    ).not.toBeInTheDocument()
    await expect(context.canvas.queryByTestId("floating-registration-bar")).not.toBeInTheDocument()
  },
}

/** Open, but without a term: nobody can register yet. */
export const NoTerms: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogDetail({ ...CATALOG_EVENT, terms: [] }))
  },
  play: async (context) => {
    await showsText("Zatím se nelze přihlásit")
    await expect(
      context.canvas.queryByRole("link", { name: "Vyplnit přihlášku" }),
    ).not.toBeInTheDocument()
    await expect(context.canvas.queryByTestId("floating-registration-bar")).not.toBeInTheDocument()
  },
}

/** No photos and no public contact: those sections are left out. */
export const NoPhotosNoContact: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogDetail({ ...CATALOG_EVENT, photos: [], contact: null }))
  },
  play: async (context) => {
    await showsHeading(CATALOG_EVENT.name)(context)
    const email = CATALOG_EVENT.contact?.email
    if (email) await expect(context.canvas.queryByText(email)).not.toBeInTheDocument()
  },
}

/** A public name can be shared without publishing an e-mail or phone number. */
export const PartialPublicContact: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.catalogDetail({
        ...CATALOG_EVENT,
        contact: { name: "Jana Nováková", email: null, phone: null },
      }),
    )
  },
  play: async ({ canvas }) => {
    await showsText("Jana Nováková")
    await expect(canvas.queryByRole("link", { name: /@/ })).not.toBeInTheDocument()
  },
}

/** Unpublished or unknown event: no event data, a way back to the catalog. */
export const Unavailable: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogUnavailable())
  },
  play: showsHeading("Akce není dostupná"),
}

/** Loading failed: an error with retry, not a missing event. */
export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogFailed())
  },
  play: showsHeading("Detail akce se nepodařilo načíst"),
}
