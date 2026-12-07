import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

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

/** Catalog detail of a published event with open registration (F55). */
export const PublicEventDetail: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogDetail())
  },
  play: async (context) => {
    await showsHeading("Letní tábor Modrá Hora 2027")(context)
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
    const terms = context.canvas.getByRole("heading", { name: "Termíny a ceny" })
    const about = context.canvas.getByRole("heading", { name: "O akci" })
    await expect(terms.compareDocumentPosition(about)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    const page = context.canvasElement.ownerDocument.documentElement
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
  },
}

/** Published before registration opens: the detail says so instead of the form link. */
export const RegistrationNotOpen: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.catalogDetail({ ...CATALOG_EVENT, registrationStatus: "not-open" }),
    )
  },
  play: () => showsText("Registrace zatím není otevřená"),
}

export const RegistrationClosed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.catalogDetail({ ...CATALOG_EVENT, registrationStatus: "closed" }),
    )
  },
  play: () => showsText("Registrace je uzavřená"),
}

/** Open, but without a term: nobody can register yet. */
export const NoTerms: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogDetail({ ...CATALOG_EVENT, terms: [] }))
  },
  play: () => showsText("Zatím se nelze přihlásit"),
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
