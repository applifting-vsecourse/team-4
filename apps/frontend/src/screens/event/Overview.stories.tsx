import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, waitFor, within } from "storybook/test"

import { env } from "@/config/env"
import { failOn, neverAnswer } from "@/screens/msw"
import {
  AT_1024,
  AT_1440,
  AT_1536,
  AT_1920,
  eventUrl,
  fitsTheWindow,
  organizerBackend,
  screenMeta,
  showsHeading,
} from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { PLACEMENTS } from "@/features/accommodation/fixtures/placementHandlers"
import {
  placementResponse,
  PLACEMENTS_STORE,
  WITHOUT_PLACEMENTS_STORE,
} from "@/features/accommodation/fixtures/placements"
import { eventDetailSchema, eventTermSchema } from "@/features/events/api/eventSchemas"
import { DRAFT_EVENT, OPEN_EVENT } from "@/features/events/fixtures/events"
import { eventHandlers } from "@/features/events/fixtures/handlers"
import { ORGANIZATION } from "@/features/organizations/fixtures/organizations"
import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import {
  makeEventToDo,
  makeRegistrationList,
  makeRegistrationSummary,
} from "@/features/registrations/fixtures/registrations"

const draftUrl = `/organizations/${ORGANIZATION.id}/events/${DRAFT_EVENT.id}`
const meta = {
  title: "Screens/Event/Overview",
  ...screenMeta,
  args: { url: eventUrl() },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

async function expectRoundedToDoCorners(region: HTMLElement) {
  const list = within(region).getByRole("list")
  list.scrollIntoView({ block: "center" })
  const { left, right, top, bottom } = list.getBoundingClientRect()
  for (const x of [left + 1, right - 1]) {
    for (const y of [top + 1, bottom - 1]) {
      await expect(list.contains(document.elementFromPoint(x, y))).toBe(false)
    }
  }
}

/** Management of one event with open registration (S2-04). */
export const Overview: StoryObj<typeof meta> = {
  play: async (context) => {
    await showsHeading("Letní tábor Modrá Hora 2027")(context)
    await expect(
      context.canvas.queryByRole("navigation", { name: "Části akce" }),
    ).not.toBeInTheDocument()
    await expect(
      await context.canvas.findByText("Žádné žádosti nečekají na vaše rozhodnutí."),
    ).toBeVisible()
    // The scrolling row of the bar leaves room for the 3px focus ring of its items.
    const link = context.canvas.getByRole("link", { name: "Přehled" })
    let viewport = link.parentElement
    while (viewport && getComputedStyle(viewport).overflowX !== "auto") {
      viewport = viewport.parentElement
    }
    if (!viewport) throw new Error("The navigation row does not scroll")
    const style = getComputedStyle(viewport)
    for (const side of [style.paddingTop, style.paddingBottom, style.paddingLeft]) {
      await expect(parseFloat(side)).toBeGreaterThanOrEqual(3)
    }
  },
}

/**
 * One card per section of the event in Souhrn, the charts in Statistiky (S5-06). The tabs
 * sit below K vyřízení, which stays in view on both (S5-T07-6).
 */
export const OverviewCharts: StoryObj<typeof meta> = {
  play: async ({ canvas, userEvent }) => {
    const cards = within(await canvas.findByRole("tabpanel", { name: "Souhrn" }))
    await expect(canvas.getByRole("tab", { name: "Souhrn" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    for (const [title, link, path] of [
      ["Přihlášky", "Zobrazit přihlášky", "/registrations"],
      ["Platby", "Zobrazit k doplacení", "/registrations?payment=owing"],
      ["Platby", "Platby a salda", "/payments"],
      ["Ubytování", "Zobrazit ubytování", "/rooms"],
      ["Stravování", "Zobrazit stravování", "/meals"],
      ["Program", "Zobrazit program", "/programme"],
      ["Nastavení", "Zobrazit nastavení", "/settings"],
    ] as const) {
      await expect(
        await cards.findByText(title, { selector: '[data-slot="card-title"]' }),
      ).toBeVisible()
      await expect(cards.getByRole("link", { name: link })).toHaveAttribute(
        "href",
        `${eventUrl()}${path}`,
      )
    }
    await expect(await cards.findByText("z 2 termínů bez naplánovaných položek.")).toBeVisible()
    await expect(await cards.findByText("Potvrzených účastníků bez pokoje.")).toBeVisible()
    await expect(await cards.findByText(/Strávníků v termínu Turnus 1/)).toBeVisible()
    await expect(cards.queryByText("Vývoj přihlášek")).not.toBeInTheDocument()

    const statistics = await openStatistics({ canvas, userEvent })
    await expect(canvas.getByRole("region", { name: /^K vyřízení/ })).toBeVisible()
    await expect(statistics.queryByText("Zobrazit přihlášky")).not.toBeInTheDocument()
    const chart = await statistics.findByRole("img", { name: "Přihlášená místa v čase, 5 z 42" })
    await expect(chart).toBeVisible()
    // Clicking a chart focuses one of its layers; it shows no outline.
    const layer = chart.querySelector<SVGGElement>("g[class*=recharts-zIndex-layer]")!
    layer.focus()
    await expect(getComputedStyle(layer).outlineStyle).toBe("none")
    // The journey of the registrations: each stage opens the people in it.
    const journey = within(
      statistics.getByText("Cesta přihlášky").closest<HTMLElement>("[data-slot=card]")!,
    )
    await expect(journey.getByRole("link", { name: /Potvrzeno/ })).toHaveAttribute(
      "href",
      `${eventUrl()}/registrations?status=confirmed`,
    )
    await expect(await journey.findByRole("link", { name: /Ubytováno/ })).toHaveAttribute(
      "href",
      `${eventUrl()}/rooms`,
    )
    await expect(
      statistics.getByRole("img", { name: "Přijaté a zbývající platby podle termínů" }),
    ).toBeVisible()
    await expect(
      statistics.getByRole("progressbar", { name: "Obsazenost termínu Turnus 1" }),
    ).toBeVisible()
    // A term row opens that term's registrations.
    const interest = within(
      statistics.getByText("Zájem o termíny").closest<HTMLElement>("[data-slot=card]")!,
    )
    await expect(interest.getByRole("link", { name: /Turnus 1/ })).toHaveAttribute(
      "href",
      expect.stringContaining("termId=0190c0de-0000-7000-8000-000000000101"),
    )
  },
}

/** A link with `?tab=statistics` opens the charts; an unknown tab falls back to Souhrn (S5-T07-6). */
export const OverviewStatistics: StoryObj<typeof meta> = {
  args: { url: eventUrl("?tab=statistics") },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Statistiky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    const statistics = within(canvas.getByRole("tabpanel", { name: "Statistiky" }))
    for (const title of CHARTS) await expect(await statistics.findByText(title)).toBeVisible()
  },
}

export const OverviewWithUnknownTab: StoryObj<typeof meta> = {
  args: { url: eventUrl("?tab=charts") },
  play: async ({ canvas }) => {
    const cards = within(await canvas.findByRole("tabpanel", { name: "Souhrn" }))
    await expect(
      await cards.findByText("Přihlášky", { selector: '[data-slot="card-title"]' }),
    ).toBeVisible()
  },
}

/** No registration yet: the trend says what is missing instead of an empty chart. */
export const OverviewWithoutRegistrations: StoryObj<typeof meta> = {
  args: { url: eventUrl("?tab=statistics") },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(`${env.VITE_API_URL}${eventUrl()}/registrations`, () =>
        HttpResponse.json(makeRegistrationList([])),
      ),
    )
  },
  play: async () => {
    await showsText("Zatím nedorazila žádná přihláška, vývoj se zobrazí po první z nich.")
  },
}

/** A long run of days: the places asked for climb towards the capacity. */
export const OverviewWithManyDays: StoryObj<typeof meta> = {
  args: { url: eventUrl("?tab=statistics") },
  beforeEach: ({ msw }) => {
    const registrations = Array.from({ length: 20 }, (_, index) =>
      makeRegistrationSummary({
        id: `0190c0de-0000-7000-8000-${String(900 + index).padStart(12, "0")}`,
        receivedAt: `2027-03-${String(index + 1).padStart(2, "0")}T10:00:00.000Z`,
      }),
    )
    msw.use(
      http.get(`${env.VITE_API_URL}${eventUrl()}/registrations`, () =>
        HttpResponse.json(makeRegistrationList(registrations)),
      ),
    )
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("img", { name: "Přihlášená místa v čase, 20 z 42" }),
    ).toBeVisible()
  },
}

/**
 * K vyřízení (F36): requests to decide, participations waiting for the
 * evaluation and confirmed ones without a room, each opening its screen.
 */
export const OverviewWithToDo: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.eventToDo(makeEventToDo({ pendingRequestCount: 2 })))
  },
  play: async ({ canvas, userEvent }) => {
    await showsHeading("Letní tábor Modrá Hora 2027")({ canvas })
    const region = canvas.getByRole("region", { name: /^K vyřízení/ })
    const toDo = within(region)
    await expect(await toDo.findByRole("link", { name: /Žádosti o změnu/ })).toHaveAttribute(
      "href",
      `${eventUrl()}/registrations?view=approvals`,
    )
    await expect(
      toDo.getByRole("link", { name: /Čeká na vyhodnocení · Turnus 1/ }),
    ).toHaveAttribute("href", expect.stringContaining("view=evaluation"))
    await expect(toDo.getByRole("link", { name: /Bez pokoje · Turnus 1/ })).toHaveAttribute(
      "href",
      expect.stringContaining("/rooms?tab=split"),
    )
    // A settled term has no line.
    await expect(toDo.queryByText(/Turnus 2/)).not.toBeInTheDocument()
    await expect(toDo.queryByText("Vše vyřízeno")).not.toBeInTheDocument()
    for (const link of [
      toDo.getByRole("link", { name: /Žádosti o změnu/ }),
      toDo.getByRole("link", { name: /Bez pokoje · Turnus 1/ }),
    ]) {
      await userEvent.hover(link)
      await expectRoundedToDoCorners(region)
    }
  },
}

/** More than three lines fold the section; its badge counts all of them. */
export const OverviewWithManyToDo: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.eventToDo(
        makeEventToDo({
          pendingRequestCount: 2,
          terms: [
            {
              termId: "0190c0de-0000-7000-8000-000000000101",
              label: "Turnus 1",
              pending: 1,
              unplaced: 2,
            },
            {
              termId: "0190c0de-0000-7000-8000-000000000102",
              label: "Turnus 2",
              pending: 3,
              unplaced: 1,
            },
          ],
        }),
      ),
    )
  },
  play: async ({ canvas, userEvent }) => {
    await showsHeading("Letní tábor Modrá Hora 2027")({ canvas })
    // The region is read again after the data arrive: loading renders another element.
    await expect(await canvas.findByText("Počet úkolů:")).toBeInTheDocument()
    const region = within(canvas.getByRole("region", { name: /^K vyřízení/ }))
    // Žádosti, pending ×2 and unplaced ×2: five lines.
    await expect(region.getByText("5")).toBeVisible()
    await expect(region.getByRole("link", { name: /Žádosti o změnu/ })).toBeVisible()
    const toggle = region.getByRole("button", { name: /K vyřízení/ })
    await expect(toggle).toHaveAttribute("aria-expanded", "true")
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute("aria-expanded", "false")
    // The badge stays in view while the list is folded.
    await expect(region.getByText("5")).toBeVisible()
    // Leave the stored state as found, so other stories show the section open.
    await userEvent.click(toggle)
  },
}

export const OverviewWithSingleToDo: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.eventToDo(
        makeEventToDo({
          terms: makeEventToDo()
            .terms.filter((term) => term.unplaced > 0)
            .map((term) => ({ ...term, pending: 0 })),
        }),
      ),
    )
  },
  play: async ({ canvas, userEvent }) => {
    const region = await canvas.findByRole("region", { name: "K vyřízení" })
    const link = await within(region).findByRole("link", { name: /Bez pokoje · Turnus 1/ })
    await userEvent.hover(link)
    await expectRoundedToDoCorners(region)
  },
}

export const OverviewWithSingleToDoDark: StoryObj<typeof meta> = {
  ...OverviewWithSingleToDo,
  globals: { theme: "dark" },
}

export const OverviewWithTips: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    const endpoint = `${env.VITE_API_URL}${eventUrl()}`
    const event = eventDetailSchema.parse({
      ...OPEN_EVENT,
      isPublished: false,
      photos: [],
      contact: null,
      conditions: "",
    })
    msw.use(
      http.get(endpoint, () => HttpResponse.json(event)),
      http.get(`${endpoint}/accommodation/evaluation-mode`, () =>
        HttpResponse.json({ mode: "manual" }),
      ),
      ...organizerBackend(),
    )
  },
  play: async ({ canvas }) => {
    await showsHeading(OPEN_EVENT.name)({ canvas })
    const tips = within(await canvas.findByRole("region", { name: "Tipy pro akci" }))
    await expect(
      await tips.findByRole("heading", { name: "Zviditelněte akci v katalogu" }),
    ).toBeVisible()
    await expect(
      await tips.findByRole("heading", { name: "Doplňte veřejnou prezentaci" }),
    ).toBeVisible()
    await expect(
      await tips.findByRole("heading", { name: "Zapněte automatické přepočítání návrhu" }),
    ).toBeVisible()
    await expect(tips.getByRole("link", { name: "Nastavit katalog" })).toHaveAttribute(
      "href",
      `${eventUrl()}/settings#publication-heading`,
    )
    await expect(tips.getByRole("link", { name: "Upravit prezentaci" })).toHaveAttribute(
      "href",
      `${eventUrl()}/settings#public-presentation-heading`,
    )
    await expect(tips.getByRole("link", { name: "Upravit automatizaci" })).toHaveAttribute(
      "href",
      `${eventUrl()}/settings#automation-heading`,
    )
  },
}

export const DraftWithMissingPaymentSettings: StoryObj<typeof meta> = {
  args: { url: draftUrl },
  play: async (context) => {
    await showsHeading(DRAFT_EVENT.name)(context)
    const readiness = within(
      context.canvas.getByRole("region", { name: "Před otevřením přihlašování" }),
    )
    await expect(readiness.getByText("Číslo účtu a počet dní do připomenutí platby")).toBeVisible()
    await expect(readiness.queryByText("Alespoň jeden termín")).not.toBeInTheDocument()
    await expect(readiness.getByRole("link", { name: "Doplnit" })).toHaveAttribute(
      "href",
      `/organizations/${ORGANIZATION.id}/events/${DRAFT_EVENT.id}/settings#payments-heading`,
    )
  },
}

export const AddFirstTermFromOverview: StoryObj<typeof meta> = {
  args: { url: draftUrl },
  beforeEach: ({ msw }) => {
    const endpoint = `${env.VITE_API_URL}${draftUrl}`
    let event = eventDetailSchema.parse({
      ...DRAFT_EVENT,
      terms: [],
      openingBlockers: ["terms", "paymentSettings"],
    })
    msw.use(
      http.get(endpoint, () => HttpResponse.json(event)),
      ...organizerBackend(),
      http.post(`${endpoint}/terms`, async ({ request }) => {
        const input = eventTermSchema
          .pick({
            label: true,
            startDate: true,
            endDate: true,
            priceMinor: true,
          })
          .parse(await request.json())
        event = eventDetailSchema.parse({
          ...event,
          terms: [{ ...DRAFT_EVENT.terms[0], ...input }],
          openingBlockers: ["paymentSettings"],
        })
        return HttpResponse.json(event)
      }),
    )
  },
  play: async ({ canvas, userEvent }) => {
    await showsHeading(DRAFT_EVENT.name)({ canvas })
    await expect(await canvas.findByText("Alespoň jeden termín")).toBeVisible()
    await expect(canvas.queryByText("Tato akce zatím nemá žádný termín.")).not.toBeInTheDocument()
    await userEvent.click(await canvas.findByRole("button", { name: "Přidat termín" }))
    const page = within(document.body)
    const dialog = within(await page.findByRole("dialog", { name: "Nový termín" }))
    await userEvent.type(dialog.getByLabelText("Označení"), "První termín")
    for (const field of ["Začátek", "Konec"]) {
      await userEvent.click(dialog.getByLabelText(field))
      const day = await waitFor(() => {
        const calendar = document.querySelector<HTMLElement>(
          '[data-slot="popover-content"][data-state="open"]',
        )
        if (!calendar) throw new Error("The date picker is closed")
        return within(calendar).getByRole("button", { name: /(?:^|, )15\./ })
      })
      await userEvent.click(day)
    }
    await userEvent.type(dialog.getByLabelText("Cena (Kč)"), "500")
    await userEvent.click(dialog.getByRole("button", { name: "Uložit termín" }))

    const terms = within(await canvas.findByRole("region", { name: "Termíny a ceny" }))
    await expect(terms.getByRole("row", { name: /První termín/ })).toHaveTextContent("500 Kč")
  },
}

const EVENT = "/organizations/:organizationId/events/:eventId"

export const SummaryLoading: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", `${EVENT}/registrations`))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("status", { name: "Načítání souhrnu" })).toBeVisible()
    // The tabs stay while their content loads.
    await expect(canvas.getByRole("tablist", { name: "Přehled akce" })).toBeVisible()
    await showsText("Žádné žádosti nečekají na vaše rozhodnutí.")
  },
}

export const ToDoLoading: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", `${EVENT}/to-do`))
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("status", { name: "Načítání úkolů k vyřízení" }),
    ).toBeVisible()
    await expect(canvas.queryByText("Vše vyřízeno")).not.toBeInTheDocument()
  },
}

export const SummaryLoadFailed: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", `${EVENT}/registrations`))
  },
  play: async ({ canvas }) => {
    await showsText("Souhrn se nepodařilo načíst")
    await showsText("Žádné žádosti nečekají na vaše rozhodnutí.")
    await expect(canvas.getByRole("tablist", { name: "Přehled akce" })).toBeVisible()
  },
}

export const ToDoLoadFailed: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", `${EVENT}/to-do`))
  },
  play: async ({ canvas }) => {
    await showsText("Úkoly k vyřízení se nepodařilo načíst")
    await expect(canvas.queryByText("Vše vyřízeno")).not.toBeInTheDocument()
  },
}

/** Open without a term: none can be added any more. */
export const OpenWithoutTerms: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...eventHandlers.detail({ ...OPEN_EVENT, terms: [] }))
  },
  play: async ({ canvas }) => {
    await showsText("Od otevření přihlašování jsou termíny zamčené, nový termín už nelze přidat.")
    // Wait for the pending requests too, so the page is checked once settled.
    await showsText("Žádné žádosti nečekají na vaše rozhodnutí.")
    // Nothing to sum up or chart: no tabs (S5-T07-6).
    await expect(canvas.queryByRole("tablist", { name: "Přehled akce" })).not.toBeInTheDocument()
  },
}

export const EventUnavailable: StoryObj<typeof meta> = {
  args: { url: `/organizations/${ORGANIZATION.id}/events/0190c0de-0000-7000-8000-000000000999` },
  play: () => showsText("Záznam není dostupný"),
}

/** The overview with tasks to do, at an organizer's desktop (S5-T07). */
async function fitsWithToDo({ canvas }: Pick<StoryContext, "canvas">) {
  await showsHeading("Letní tábor Modrá Hora 2027")({ canvas })
  const summary = within(await canvas.findByRole("tabpanel", { name: "Souhrn" }))
  await summary.findByText("Přihlášky", { selector: '[data-slot="card-title"]' })
  await expect(await canvas.findByRole("link", { name: /Žádosti o změnu/ })).toBeVisible()
  await toDoAboveTabs(canvas)
  await fitsTheWindow()
}

/** Opens the Statistiky tab and waits for its first chart; returns the tab's panel. */
async function openStatistics({ canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">) {
  await userEvent.click(await canvas.findByRole("tab", { name: "Statistiky" }))
  const statistics = within(canvas.getByRole("tabpanel", { name: "Statistiky" }))
  await statistics.findByRole("img", { name: /^Přihlášená místa v čase/ })
  return statistics
}

/** K vyřízení stays above the tabs, in view whichever tab is open (S5-T07-6). */
async function toDoAboveTabs(canvas: StoryContext["canvas"]) {
  const toDo = canvas.getByRole("region", { name: /^K vyřízení/ })
  const tabs = canvas.getByRole("tablist", { name: "Přehled akce" })
  await expect(toDo.getBoundingClientRect().bottom).toBeLessThan(tabs.getBoundingClientRect().top)
}

const SECTION_CARDS = [
  "Přihlášky",
  "Platby",
  "Ubytování",
  "Stravování",
  "Program",
  "Nastavení",
] as const
const CHARTS = [
  "Vývoj přihlášek",
  "Cesta přihlášky",
  "Peníze po termínech",
  "Zájem o termíny",
] as const

/** The titles of the section cards in Souhrn, in the order of `SECTION_CARDS`. */
function sectionCardTitles(summary: HTMLElement): HTMLElement[] {
  return SECTION_CARDS.map((title) =>
    within(summary).getByText(title, { selector: '[data-slot="card-title"]' }),
  )
}

/** The top of a chart's title in Statistiky. */
function chartTop(statistics: HTMLElement, title: (typeof CHARTS)[number]): number {
  return within(statistics).getByText(title).getBoundingClientRect().top
}

/** At 1024 px with tasks to do. */
export const OverviewAt1024: StoryObj<typeof meta> = {
  globals: AT_1024,
  beforeEach: OverviewWithManyToDo.beforeEach,
  play: fitsWithToDo,
}

/**
 * At 1440 px in the dark theme with tasks to do: the section cards three in a row in
 * Souhrn, the charts in two columns in Statistiky.
 */
export const OverviewAt1440Dark: StoryObj<typeof meta> = {
  globals: { ...AT_1440, theme: "dark" },
  beforeEach: OverviewWithManyToDo.beforeEach,
  play: async ({ canvas, userEvent }) => {
    await fitsWithToDo({ canvas })
    const summary = canvas.getByRole("tabpanel", { name: "Souhrn" })
    const tops = sectionCardTitles(summary).map((title) => title.getBoundingClientRect().top)
    // Přihlášky, Platby and Ubytování in the first row; the other three in the second.
    const [firstRow, secondRow] = [tops.slice(0, 3), tops.slice(3)]
    await expect(new Set(firstRow).size).toBe(1)
    await expect(new Set(secondRow).size).toBe(1)
    await expect(Math.min(...secondRow)).toBeGreaterThan(Math.max(...firstRow))

    await openStatistics({ canvas, userEvent })
    // Registrations in the first column, money and terms in the second.
    const statistics = canvas.getByRole("tabpanel", { name: "Statistiky" })
    const top = (title: (typeof CHARTS)[number]) => chartTop(statistics, title)
    await expect(top("Peníze po termínech")).toBe(top("Vývoj přihlášek"))
    await expect(top("Cesta přihlášky")).toBeGreaterThan(top("Vývoj přihlášek"))
    await expect(top("Zájem o termíny")).toBeGreaterThan(top("Peníze po termínech"))
    await fitsTheWindow()
  },
}

/**
 * At 1920 px the six section cards share one row in Souhrn, the four charts share one in
 * Statistiky, each at its own height, and the short to-do list keeps a readable width
 * instead of stretching across the page.
 */
export const OverviewAt1920: StoryObj<typeof meta> = {
  globals: AT_1920,
  beforeEach: OverviewWithManyToDo.beforeEach,
  play: async ({ canvas, userEvent }) => {
    await fitsWithToDo({ canvas })
    const summary = canvas.getByRole("tabpanel", { name: "Souhrn" })
    const cardTops = sectionCardTitles(summary).map((title) => title.getBoundingClientRect().top)
    await expect(new Set(cardTops).size).toBe(1)
    await openStatistics({ canvas, userEvent })
    const statistics = canvas.getByRole("tabpanel", { name: "Statistiky" })
    const tops = CHARTS.map((title) => chartTop(statistics, title))
    for (const top of tops) await expect(top).toBe(tops[0])
    await fitsTheWindow()
    const toDo = canvas
      .getByRole("link", { name: /Žádosti o změnu/ })
      .closest<HTMLElement>("[data-slot=card]")!
    await expect(toDo.getBoundingClientRect().width).toBeLessThanOrEqual(768)
    // The toggle's count stays at the list's end, not at the page's.
    const count = within(canvas.getByRole("button", { name: /K vyřízení/ })).getByText("5")
    await expect(count.getBoundingClientRect().right).toBeLessThanOrEqual(
      toDo.getBoundingClientRect().right,
    )
  },
}

/** Whether everything drawn in a card's content and footer, text included, stays inside its padding. */
async function cardContentFits(card: HTMLElement) {
  for (const slot of ["card-content", "card-footer"]) {
    const box = card.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!
    const right = box.getBoundingClientRect().right - parseFloat(getComputedStyle(box).paddingRight)
    const drawn = document.createRange()
    drawn.selectNodeContents(box)
    await expect(drawn.getBoundingClientRect().right).toBeLessThanOrEqual(right + 0.5)
  }
}

/**
 * At the narrowest width with six cards in a row, a seven-figure debt and the longest
 * action ("Zobrazit k doplacení") stay inside their cards.
 */
export const OverviewWithLargeAmounts: StoryObj<typeof meta> = {
  globals: AT_1536,
  beforeEach: ({ msw }) => {
    const registrations = Array.from({ length: 3 }, (_, index) =>
      makeRegistrationSummary({
        id: `0190c0de-0000-7000-8000-${String(950 + index).padStart(12, "0")}`,
        amountDueMinor: 50_000_000,
        balanceMinor: 50_000_000,
      }),
    )
    msw.use(
      http.get(`${env.VITE_API_URL}${eventUrl()}/registrations`, () =>
        HttpResponse.json(makeRegistrationList(registrations)),
      ),
    )
  },
  play: async ({ canvas }) => {
    const summary = await canvas.findByRole("tabpanel", { name: "Souhrn" })
    await within(summary).findByText("1 500 000 Kč", {
      normalizer: (text) => text.replace(/\s/g, " "),
    })
    const titles = sectionCardTitles(summary)
    await expect(new Set(titles.map((title) => title.getBoundingClientRect().top)).size).toBe(1)
    for (const title of titles) {
      await cardContentFits(title.closest<HTMLElement>("[data-slot=card]")!)
    }
    await fitsTheWindow()
  },
}

/**
 * Received payments include a cancelled registration's, which no longer counts as a person
 * or a debt. Rooms are counted per term: everyone placed in Turnus 1 is still without a room
 * in Turnus 2.
 */
export const OverviewTotals: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    const [first] = OPEN_EVENT.terms
    msw.use(
      http.get(`${env.VITE_API_URL}${eventUrl()}/registrations`, () =>
        HttpResponse.json(
          makeRegistrationList([
            makeRegistrationSummary({
              amountDueMinor: 450_000,
              paidMinor: 100_000,
              balanceMinor: 350_000,
              paymentState: "partial",
            }),
            makeRegistrationSummary({
              id: "0190c0de-0000-7000-8000-000000000960",
              terms: [
                {
                  termId: first!.id,
                  label: first!.label,
                  startDate: first!.startDate,
                  endDate: first!.endDate,
                  priceMinor: first!.priceMinor,
                  status: "cancelled",
                },
              ],
              amountDueMinor: 0,
              paidMinor: 200_000,
              balanceMinor: -200_000,
              paymentState: "overpaid",
            }),
          ]),
        ),
      ),
      http.get(`${env.VITE_API_URL}${PLACEMENTS}`, ({ params }) =>
        HttpResponse.json(
          placementResponse(
            params.termId === first!.id ? PLACEMENTS_STORE : WITHOUT_PLACEMENTS_STORE,
          ),
        ),
      ),
    )
  },
  play: async ({ canvas }) => {
    const summary = within(await canvas.findByRole("tabpanel", { name: "Souhrn" }))
    const spaces = (text: string) => text.replace(/\s/g, " ")
    await expect(
      await summary.findByText(/přijato celkem 3 000 Kč/, { normalizer: spaces }),
    ).toBeVisible()
    const card = (title: string) =>
      within(
        summary
          .getByText(title, { selector: '[data-slot="card-title"]' })
          .closest<HTMLElement>("[data-slot=card]")!,
      )
    await expect(card("Přihlášky").getByText("1")).toBeVisible()
    await expect(card("Platby").getByRole("link", { name: "Platby a salda" })).toHaveAttribute(
      "href",
      `${eventUrl()}/payments`,
    )

    const terms = await card("Ubytování").findByRole("list", { name: "Ubytování po termínech" })
    await expect(card("Ubytování").getByText("12")).toBeVisible()
    const rows = within(terms).getAllByRole("listitem")
    const values = (row: HTMLElement) =>
      within(row)
        .getAllByRole("definition")
        .map((value) => value.textContent)
    // Beds with extra beds, confirmed, with a room, without one.
    await expect(rows[0]).toHaveTextContent("Turnus 1")
    await expect(values(rows[0]!)).toEqual(["15", "10", "8", "2"])
    await expect(rows[1]).toHaveTextContent("Turnus 2")
    await expect(values(rows[1]!)).toEqual(["15", "10", "0", "10"])
  },
}
