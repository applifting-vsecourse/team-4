import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"

import { screenMeta, showsHeading } from "@/screens/screenMeta"

import { publicEventHandlers } from "@/features/public-events/fixtures/handlers"

const meta = {
  title: "Screens/Public/Landing",
  ...screenMeta,
  args: { url: "/" },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

const catalogSection = (canvasElement: HTMLElement) =>
  within(within(canvasElement).getByRole("region", { name: "Kam se letos vydat?" }))

// Every way in stays available, whatever the catalog holds (F58).
const keepsWaysIn = async ({ canvasElement }: Pick<StoryContext, "canvasElement">) => {
  const entries = within(canvasElement).getByRole("navigation", { name: "Vstup do aplikace" })
  const primary = within(canvasElement).getByRole("navigation", { name: "Hlavní navigace" })
  await expect(within(primary).getByRole("link", { name: "Katalog akcí" })).toHaveAttribute(
    "href",
    "/events",
  )
  await expect(within(entries).getByRole("link", { name: "Moje přihlášky" })).toHaveAttribute(
    "href",
    "/my-registrations",
  )
  await expect(within(entries).getByRole("link", { name: "Správa akcí" })).toHaveAttribute(
    "href",
    "/organizations",
  )
  await expect(
    catalogSection(canvasElement).getByRole("link", { name: "Celý katalog" }),
  ).toHaveAttribute("href", "/events")
  const audience = within(
    within(canvasElement).getByRole("navigation", { name: "Hlavní navigace" }),
  )
  await expect(audience.getByRole("link", { name: "Pro účastníky" })).toHaveAttribute(
    "href",
    "/for-participants",
  )
  await expect(audience.getByRole("link", { name: "Pro organizátory" })).toHaveAttribute(
    "href",
    "/for-organizers",
  )
  const main = within(within(canvasElement).getByRole("main"))
  await expect(main.getByRole("link", { name: "Více pro organizátory" })).toHaveAttribute(
    "href",
    "/for-organizers",
  )
  await expect(main.getByRole("link", { name: "Více pro účastníky" })).toHaveAttribute(
    "href",
    "/for-participants",
  )
}

const showsCards = (count: number) => async (context: StoryContext) => {
  await showsHeading("Akce bez chaosu")(context)
  const section = catalogSection(context.canvasElement)
  await expect(await section.findAllByRole("heading", { level: 3 })).toHaveLength(count)
  await keepsWaysIn(context)
}

/** Landing page in brand direction G, previewing the soonest catalog events (F58). */
export const Landing: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogList())
  },
  play: async (context) => {
    await showsCards(3)(context)
    const header = within(context.canvas.getByRole("banner"))
    for (const nav of header.getAllByRole("navigation")) {
      await expect(within(nav).queryByRole("link", { current: "page" })).not.toBeInTheDocument()
    }
    const link = catalogSection(context.canvasElement).getByRole("link", {
      name: "Letní tábor Modrá Hora 2027",
    })
    await expect(link).toHaveAttribute("href", "/e/letni-tabor-2027")
    // The preview leaves the registration status to the catalog (S5-T08).
    await expect(
      link.closest('[data-slot="card"]')!.querySelector('[data-slot="badge"]'),
    ).toBeNull()
  },
}

/** Phone at 360 px: the tour's demos sit under their steps and nothing scrolls sideways. */
export const Mobile: Story = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogList())
  },
  play: async (context) => {
    await showsHeading("Akce bez chaosu")(context)
    const catalog = catalogSection(context.canvasElement)
    await expect(await catalog.findAllByRole("heading", { level: 3 })).toHaveLength(3)
    const tour = within(
      within(context.canvasElement).getByRole("region", {
        name: "Od první přihlášky po poslední platbu",
      }),
    )
    await expect(tour.getAllByRole("listitem")[0]).toHaveTextContent("Založíte akci a termíny")
    const comparison = within(context.canvasElement).getByRole("region", {
      name: "Srovnání funkcí Free a Premium",
    })
    await expect(comparison.scrollWidth).toBeLessThanOrEqual(comparison.clientWidth)
    const page = context.canvasElement.ownerDocument.documentElement
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
  },
}

/** Two published events: two cards. */
export const TwoCatalogEvents: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogListOf(2))
  },
  play: showsCards(2),
}

/** A single published event. */
export const OneCatalogEvent: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogListOf(1))
  },
  play: showsCards(1),
}

/** No published event: the section says so; the rest of the page is unchanged. */
export const EmptyCatalog: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogListEmpty())
  },
  play: async (context) => {
    await showsHeading("Akce bez chaosu")(context)
    const section = catalogSection(context.canvasElement)
    await expect(await section.findByText("Zatím žádné veřejné akce")).toBeInTheDocument()
    await keepsWaysIn(context)
  },
}

/** The catalog failed to load: an error with retry, never an empty catalog. */
export const CatalogFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogListFailed())
  },
  play: async (context) => {
    await showsHeading("Akce bez chaosu")(context)
    const section = catalogSection(context.canvasElement)
    await expect(
      await section.findByText("Akce se nepodařilo načíst", undefined, { timeout: 5000 }),
    ).toBeInTheDocument()
    await expect(section.getByRole("button", { name: "Zkusit znovu" })).toBeInTheDocument()
    await expect(section.queryByText("Zatím žádné veřejné akce")).not.toBeInTheDocument()
    await keepsWaysIn(context)
  },
}

/** The price list: four plans with final prices, the Free/Premium split and the FAQ. */
export const Pricing: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogListEmpty())
  },
  play: async ({ canvasElement }) => {
    const header = within(within(canvasElement).getByRole("banner"))
    await expect(header.getByRole("link", { name: "Ceník" })).toHaveAttribute("href", "/#cenik")

    const pricing = within(
      within(canvasElement).getByRole("region", { name: "Ceník pro organizátory" }),
    )
    await expect(pricing.getByText(/Uvedené ceny jsou konečné/)).toBeInTheDocument()
    for (const [plan, text] of [
      ["Free", "0 Kč"],
      ["Premium měsíčně", "399 Kč / měsíc"],
      ["Premium ročně", "133,25 Kč / měsíc"],
      ["Premium pro jednu akci", "20 Kč / účastník"],
    ] as const) {
      const card = pricing.getByRole("heading", { name: plan }).closest("article")!
      await expect(card).toHaveTextContent(text)
    }
    await expect(pricing.getByText("1 599 Kč za rok, platba předem")).toBeVisible()
    await expect(pricing.getByText("O 67 % levnější než měsíčně")).toBeVisible()

    const table = within(pricing.getByRole("table"))
    const row = (name: string) => within(table.getByRole("row", { name: new RegExp(name) }))
    await expect(row("Ruční správa pokojů").getAllByText("Ano")).toHaveLength(2)
    await expect(row("Návrhy pokojů").getByText("Ne")).toBeInTheDocument()
    await expect(row("Ekonomika").getByText("Ano")).toBeInTheDocument()

    const question = pricing.getByRole("button", { name: "Kdy vzniká poplatek za účastníka?" })
    await expect(question).toHaveAttribute("aria-expanded", "false")
    await userEvent.click(question)
    await expect(question).toHaveAttribute("aria-expanded", "true")
    await expect(pricing.getByText(/Při začátku prvního potvrzeného termínu/)).toBeVisible()

    await expect(pricing.getByRole("link", { name: "Založit účet" })).toHaveAttribute(
      "href",
      "/signup",
    )
    await expect(pricing.getByRole("link", { name: "Přihlásit se" })).toHaveAttribute(
      "href",
      "/login",
    )
  },
}
