import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, screen, waitFor, within } from "storybook/test"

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
import { planHandlers } from "@/features/plans/fixtures/handlers"
import { FREE_PLAN } from "@/features/plans/fixtures/plans"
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
    await context.userEvent.click(await context.canvas.findByRole("tab", { name: /K vyřízení/ }))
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
 * share navigation with the task list, whose count stays visible.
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
    ] as const) {
      await expect(
        await cards.findByText(title, { selector: '[data-slot="card-title"]' }),
      ).toBeVisible()
      await expect(cards.getByRole("link", { name: link })).toHaveAttribute(
        "href",
        `${eventUrl()}${path}`,
      )
    }
    await expect(await cards.findByText(/přihlášených osob/)).toBeVisible()
    const programme = within(
      cards
        .getByText("Program", { selector: '[data-slot="card-title"]' })
        .closest<HTMLElement>('[data-slot="card"]')!,
    )
    await expect(programme.getByText("0", { exact: true })).toBeVisible()
    await expect(programme.getByText("bodů programu")).toBeVisible()
    await expect(programme.getByText("Termíny s programem: 0 z 2.")).toBeVisible()
    await expect(await cards.findByText("potvrzené účasti bez pokoje")).toBeVisible()
    await expect(await cards.findByText(/Termín Turnus 1/)).toBeVisible()
    await expect(
      cards.queryByText("Nastavení", { selector: '[data-slot="card-title"]' }),
    ).not.toBeInTheDocument()
    await expect(cards.queryByText("Vývoj přihlášek")).not.toBeInTheDocument()

    const statistics = await openStatistics({ canvas, userEvent })
    await expect(canvas.queryByRole("region", { name: /^K vyřízení/ })).not.toBeInTheDocument()
    await expect(canvas.getByRole("tab", { name: /K vyřízení/ })).toBeVisible()
    await expect(statistics.queryByText("Zobrazit přihlášky")).not.toBeInTheDocument()
    const chart = await statistics.findByRole("img", {
      name: "Vývoj přihlášených účastí v čase: 5 přihlášených účastí, kapacita 42 lůžek",
    })
    await expect(chart).toBeVisible()
    // Clicking a chart focuses one of its layers; it shows no outline.
    const layer = chart.querySelector<SVGGElement>("g[class*=recharts-zIndex-layer]")!
    layer.focus()
    await expect(getComputedStyle(layer).outlineStyle).toBe("none")
    // Independent registration states keep their original destinations.
    const statuses = within(
      statistics.getByText("Stav přihlášek").closest<HTMLElement>("[data-slot=card]")!,
    )
    await expect(
      statuses.getByRole("link", { name: /Přihlášky s potvrzenou účastí/ }),
    ).toHaveAttribute("href", `${eventUrl()}/registrations?status=confirmed`)
    await expect(
      await statuses.findByRole("link", {
        name: /Přihlášky s pokojem v alespoň jednom termínu/,
      }),
    ).toHaveAttribute("href", `${eventUrl()}/rooms`)
    await expect(
      statistics.getByRole("img", {
        name: "Přijaté a zbývající částky podle termínů v Kč",
      }),
    ).toBeVisible()
    await expect(
      statistics.getByRole("progressbar", {
        name: /Potvrzené účasti termínu Turnus 1:/,
      }),
    ).toBeVisible()
    // A term row opens that term's registrations.
    const interest = within(
      statistics.getByText("Obsazenost termínů").closest<HTMLElement>("[data-slot=card]")!,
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
  play: async ({ canvas, userEvent }) => {
    await showsText("Zatím nedorazila žádná přihláška, vývoj se zobrazí po první z nich.")
    await userEvent.click(await canvas.findByRole("tab", { name: "Souhrn" }))
    const summary = await canvas.findByRole("tabpanel", { name: "Souhrn" })
    const payments = within(summary).getByRole("link", { name: "Zobrazit platby" })
    await expect(payments).toHaveAttribute("href", `${eventUrl()}/payments`)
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
      await canvas.findByRole("img", {
        name: "Vývoj přihlášených účastí v čase: 20 přihlášených účastí, kapacita 42 lůžek",
      }),
    ).toBeVisible()
  },
}

/**
 * K vyřízení: a registration whose e-mail failed is listed by name and opens
 * its detail on the history; failures beyond the bounded list are counted.
 */
export const OverviewWithFailedEmails: StoryObj<typeof meta> = {
  args: { url: eventUrl("?tab=todo") },
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.eventToDo(
        makeEventToDo({
          terms: [],
          failedEmails: {
            registrations: [
              {
                registrationId: "0190c0de-0000-7000-8000-000000000201",
                firstName: "Anna",
                lastName: "Nováková",
                failedCount: 2,
              },
            ],
            total: 3,
          },
        }),
      ),
    )
  },
  play: async ({ canvas }) => {
    await showsHeading("Letní tábor Modrá Hora 2027")({ canvas })
    const region = canvas.getByRole("region", { name: /^K vyřízení/ })
    const link = await within(region).findByRole("link", {
      name: /Neodeslaný e-mail · Anna Nováková/,
    })
    await expect(link).toHaveAttribute("href", expect.stringContaining("tab=history"))
    await expect(within(region).getByText(/dalších přihlášek: 2/)).toBeVisible()
    await expect(within(region).queryByText("Vše vyřízeno")).not.toBeInTheDocument()
  },
}

/**
 * K vyřízení (F36): requests to decide, participations waiting for the
 * evaluation and confirmed ones without a room, each opening its screen.
 */
export const OverviewWithToDo: StoryObj<typeof meta> = {
  args: { url: eventUrl("?tab=todo") },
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

/** All five task rows stay visible inside the task tab. */
export const OverviewWithManyToDo: StoryObj<typeof meta> = {
  args: { url: eventUrl("?tab=todo") },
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
    const tab = await canvas.findByRole("tab", { name: /K vyřízení.*5/ })
    const region = within(await canvas.findByRole("region", { name: "K vyřízení" }))
    await expect(region.getAllByRole("link")).toHaveLength(5)
    await expect(region.queryByRole("button", { name: /K vyřízení/ })).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole("tab", { name: "Souhrn" }))
    await expect(canvas.queryByRole("region", { name: "K vyřízení" })).not.toBeInTheDocument()
    await expect(tab).toHaveTextContent("5")
    await userEvent.click(tab)
    await expect(await canvas.findByRole("region", { name: "K vyřízení" })).toBeVisible()
  },
}

export const OverviewWithSingleToDo: StoryObj<typeof meta> = {
  args: { url: eventUrl("?tab=todo") },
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
  args: { url: eventUrl("?tab=todo") },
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
  play: async ({ canvas, userEvent }) => {
    await showsHeading(OPEN_EVENT.name)({ canvas })
    const tipRegion = await canvas.findByRole("region", { name: "Tipy pro akci" })
    await expect(tipRegion.closest('[role="tabpanel"]')).toBeNull()
    for (const name of [/K vyřízení/, /^Souhrn$/, /^Statistiky$/]) {
      await userEvent.click(canvas.getByRole("tab", { name }))
      const panel = await canvas.findByRole("tabpanel", { name })
      await waitFor(() =>
        expect(tipRegion.getBoundingClientRect().top).toBeGreaterThanOrEqual(
          panel.getBoundingClientRect().bottom,
        ),
      )
      await expect(tipRegion).toBeVisible()
    }
    const tips = within(tipRegion)
    await expect(
      await tips.findByRole("heading", { name: "Zviditelněte akci v katalogu" }),
    ).toBeVisible()
    await expect(
      await tips.findByRole("heading", { name: "Doplňte veřejnou prezentaci" }),
    ).toBeVisible()
    await expect(
      await tips.findByRole("heading", {
        name: "Automatické přepočítávání návrhu",
      }),
    ).toBeVisible()
    await expect(
      await tips.findByText(
        "Návrh přijetí se přepočítá při změně údajů. Účast dál potvrzujete vy.",
      ),
    ).toBeVisible()
    await expect(tips.getByRole("link", { name: "Nastavit katalog" })).toHaveAttribute(
      "href",
      `${eventUrl()}/settings#publication-heading`,
    )
    await expect(tips.getByRole("link", { name: "Upravit prezentaci" })).toHaveAttribute(
      "href",
      `${eventUrl()}/settings#public-presentation-heading`,
    )
    await expect(tips.getByRole("link", { name: "Nastavit automatizaci" })).toHaveAttribute(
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
    // A closing popover stays until its exit animation ends; on CI it has stayed
    // past the wait. Without animations it leaves at once.
    const still = document.createElement("style")
    still.textContent = "*, *::before, *::after { animation: none !important; }"
    document.head.append(still)
    return () => still.remove()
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
      const trigger = dialog.getByLabelText(field)
      await userEvent.click(trigger)
      const day = await waitFor(() => {
        const calendar = document.querySelector<HTMLElement>(
          '[data-slot="popover-content"][data-state="open"]',
        )
        if (!calendar) throw new Error("The date picker is closed")
        return within(calendar).getByRole("button", { name: /(?:^|, )15\./ })
      })
      await userEvent.click(day)
      // The closed calendar returns focus to its trigger only once it is gone;
      // opening the next one earlier lets that focus close it again.
      await waitFor(() => {
        const left = document.querySelector<HTMLElement>('[data-slot="popover-content"]')
        // `open` means the day click was lost, `closed` that it never unmounted.
        if (left) throw new Error(`The date picker stayed, state ${left.dataset.state}`)
      })
      await expect(trigger).toHaveTextContent(/^15\./)
    }
    await userEvent.type(dialog.getByLabelText("Cena (Kč)"), "500")
    await userEvent.click(dialog.getByRole("button", { name: "Uložit termín" }))
    await waitFor(() => {
      if (page.queryByRole("dialog")) throw new Error("The term dialog is still open")
    })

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
    await expect(canvas.getByRole("tab", { name: /K vyřízení/ })).toBeVisible()
  },
}

export const ToDoLoading: StoryObj<typeof meta> = {
  args: { url: eventUrl("?tab=todo") },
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
    await expect(canvas.getByRole("tab", { name: /K vyřízení/ })).toBeVisible()
    await expect(canvas.getByRole("tablist", { name: "Přehled akce" })).toBeVisible()
  },
}

export const ToDoLoadFailed: StoryObj<typeof meta> = {
  args: { url: eventUrl("?tab=todo") },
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
async function fitsWithToDo({ canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">) {
  await showsHeading("Letní tábor Modrá Hora 2027")({ canvas })
  const summary = within(await canvas.findByRole("tabpanel", { name: "Souhrn" }))
  await summary.findByText("Přihlášky", { selector: '[data-slot="card-title"]' })
  await userEvent.click(await canvas.findByRole("tab", { name: /K vyřízení/ }))
  await expect(await canvas.findByRole("link", { name: /Žádosti o změnu/ })).toBeVisible()
  await toDoInsideTab(canvas)
  await userEvent.click(canvas.getByRole("tab", { name: "Souhrn" }))
  await fitsTheWindow()
}

/** Opens the Statistiky tab and waits for its first chart; returns the tab's panel. */
async function openStatistics({ canvas, userEvent }: Pick<StoryContext, "canvas" | "userEvent">) {
  await userEvent.click(await canvas.findByRole("tab", { name: "Statistiky" }))
  const statistics = within(canvas.getByRole("tabpanel", { name: "Statistiky" }))
  await statistics.findByRole("img", { name: /^Vývoj přihlášených účastí v čase:/ })
  return statistics
}

/** The task list lives inside its active panel, below the navigation. */
async function toDoInsideTab(canvas: StoryContext["canvas"]) {
  const toDo = canvas.getByRole("region", { name: /^K vyřízení/ })
  const tabs = canvas.getByRole("tablist", { name: "Přehled akce" })
  await expect(toDo.closest('[role="tabpanel"]')).toHaveAttribute("data-state", "active")
  await expect(toDo.getBoundingClientRect().top).toBeGreaterThan(
    tabs.getBoundingClientRect().bottom,
  )
}

const SECTION_CARDS = ["Přihlášky", "Platby", "Ubytování", "Stravování", "Program"] as const
const CHARTS = [
  "Vývoj přihlášek",
  "Stav přihlášek",
  "Platby podle termínů",
  "Obsazenost termínů",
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
 * Souhrn and the statistics use two aligned rows.
 */
export const OverviewAt1440Dark: StoryObj<typeof meta> = {
  globals: { ...AT_1440, theme: "dark" },
  beforeEach: OverviewWithManyToDo.beforeEach,
  play: async ({ canvas, userEvent }) => {
    await fitsWithToDo({ canvas, userEvent })
    const summary = canvas.getByRole("tabpanel", { name: "Souhrn" })
    const tops = sectionCardTitles(summary).map((title) => title.getBoundingClientRect().top)
    // Přihlášky, Platby and Ubytování in the first row; the other two in the second.
    const [firstRow, secondRow] = [tops.slice(0, 3), tops.slice(3)]
    await expect(new Set(firstRow).size).toBe(1)
    await expect(new Set(secondRow).size).toBe(1)
    await expect(Math.min(...secondRow)).toBeGreaterThan(Math.max(...firstRow))
    const cards = sectionCardTitles(summary).map((title) =>
      title.closest<HTMLElement>("[data-slot=card]")!,
    )
    for (const card of cards) {
      await expect(card.getBoundingClientRect().height).toBeLessThan(window.innerHeight / 2)
    }
    for (const row of [cards.slice(0, 3), cards.slice(3)]) {
      for (const measure of [
        (card: HTMLElement) => card.getBoundingClientRect().height,
        (card: HTMLElement) =>
          card.querySelector('[data-slot="card-content"]')!.getBoundingClientRect().top,
        (card: HTMLElement) =>
          card.querySelector('[data-slot="card-footer"]')!.getBoundingClientRect().top,
      ]) {
        const values = row.map(measure)
        await expect(Math.max(...values) - Math.min(...values)).toBeLessThan(1)
      }
    }

    await openStatistics({ canvas, userEvent })
    const statistics = canvas.getByRole("tabpanel", { name: "Statistiky" })
    const top = (title: (typeof CHARTS)[number]) => chartTop(statistics, title)
    await expect(top("Stav přihlášek")).toBe(top("Vývoj přihlášek"))
    await expect(top("Platby podle termínů")).toBe(top("Obsazenost termínů"))
    await expect(top("Platby podle termínů")).toBeGreaterThan(top("Vývoj přihlášek"))
    const heights = CHARTS.map(
      (title) =>
        within(statistics)
          .getByText(title)
          .closest<HTMLElement>("[data-slot=card]")!
          .getBoundingClientRect().height,
    )
    await expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1)
    await fitsTheWindow()
  },
}

/**
 * At 1920 px the five section cards use three columns in Souhrn and the four statistics
 * cards share two aligned rows at a common height.
 */
export const OverviewAt1920: StoryObj<typeof meta> = {
  globals: AT_1920,
  beforeEach: OverviewWithManyToDo.beforeEach,
  play: async ({ canvas, userEvent }) => {
    await fitsWithToDo({ canvas, userEvent })
    const summary = canvas.getByRole("tabpanel", { name: "Souhrn" })
    const cardTops = sectionCardTitles(summary).map((title) => title.getBoundingClientRect().top)
    const [firstRow, secondRow] = [cardTops.slice(0, 3), cardTops.slice(3)]
    await expect(new Set(firstRow).size).toBe(1)
    await expect(new Set(secondRow).size).toBe(1)
    await expect(Math.min(...secondRow)).toBeGreaterThan(Math.max(...firstRow))
    await openStatistics({ canvas, userEvent })
    const statistics = canvas.getByRole("tabpanel", { name: "Statistiky" })
    const top = (title: (typeof CHARTS)[number]) => chartTop(statistics, title)
    await expect(top("Stav přihlášek")).toBe(top("Vývoj přihlášek"))
    await expect(top("Platby podle termínů")).toBe(top("Obsazenost termínů"))
    await expect(top("Platby podle termínů")).toBeGreaterThan(top("Vývoj přihlášek"))
    const heights = CHARTS.map(
      (title) =>
        within(statistics)
          .getByText(title)
          .closest<HTMLElement>("[data-slot=card]")!
          .getBoundingClientRect().height,
    )
    await expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1)
    await fitsTheWindow()
    await userEvent.click(canvas.getByRole("tab", { name: /K vyřízení/ }))
    const toDo = canvas
      .getByRole("link", { name: /Žádosti o změnu/ })
      .closest<HTMLElement>("[data-slot=card]")!
    const taskPanel = canvas.getByRole("tabpanel", { name: /K vyřízení/ })
    const panelStyle = getComputedStyle(taskPanel)
    const availableWidth =
      taskPanel.getBoundingClientRect().width -
      parseFloat(panelStyle.paddingLeft) -
      parseFloat(panelStyle.paddingRight) -
      parseFloat(panelStyle.borderLeftWidth) -
      parseFloat(panelStyle.borderRightWidth)
    await expect(Math.abs(toDo.getBoundingClientRect().width - availableWidth)).toBeLessThan(1)
    // The count belongs to the task tab and remains visible.
    const count = within(canvas.getByRole("tab", { name: /K vyřízení/ })).getByText("5")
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
 * At 1536 px, a seven-figure debt and the longest payment action stay inside their cards.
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
    const owingLink = within(summary).getByRole("link", { name: "Zobrazit k doplacení" })
    await expect(owingLink).toHaveAttribute("href", `${eventUrl()}/registrations?payment=owing`)
    const titles = sectionCardTitles(summary)
    const cardTops = titles.map((title) => title.getBoundingClientRect().top)
    const [firstRow, secondRow] = [cardTops.slice(0, 3), cardTops.slice(3)]
    await expect(new Set(firstRow).size).toBe(1)
    await expect(new Set(secondRow).size).toBe(1)
    await expect(Math.min(...secondRow)).toBeGreaterThan(Math.max(...firstRow))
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
  play: async ({ canvas, userEvent }) => {
    const summary = within(await canvas.findByRole("tabpanel", { name: "Souhrn" }))
    const spaces = (text: string) => text.replace(/\s/g, " ")
    await expect(
      await summary.findByText(/Přijato celkem 3 000 Kč/, { normalizer: spaces }),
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

    await expect(await card("Ubytování").findByText("12")).toBeVisible()
    await expect(
      card("Ubytování").queryByRole("list", { name: "Ubytování po termínech" }),
    ).not.toBeInTheDocument()
    await expect(
      card("Ubytování").getByRole("link", { name: "Zobrazit ubytování" }),
    ).toHaveAttribute("href", `${eventUrl()}/rooms`)
    await expect(card("Platby").getByRole("link", { name: "Platby a salda" })).toHaveAttribute(
      "data-variant",
      "link",
    )
    await userEvent.click(
      card("Platby").getByRole("button", { name: "Co zahrnuje přijatá částka" }),
    )
    await expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Přijatá částka zahrnuje i platby ke zrušeným přihláškám a je snížená o vratky.",
    )
    await userEvent.keyboard("{Escape}")
  },
}

/** The overview uses programme counts already included in the event response. */
export const ProgrammeCounts: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...eventHandlers.detail(
        eventDetailSchema.parse({
          ...OPEN_EVENT,
          terms: OPEN_EVENT.terms.map((term, index) => ({
            ...term,
            programmeItemCount: index === 0 ? 3 : 5,
          })),
        }),
      ),
    )
  },
  play: async ({ canvas }) => {
    const title = await canvas.findByText("Program", { selector: '[data-slot="card-title"]' })
    const programme = within(title.closest<HTMLElement>('[data-slot="card"]')!)
    await expect(await programme.findByText("8", { exact: true })).toBeVisible()
    await expect(programme.getByText("bodů programu")).toBeVisible()
    await expect(programme.getByText("Termíny s programem: 2 z 2.")).toBeVisible()
    await expect(programme.queryByText(/připraven|zveřejněn/i)).not.toBeInTheDocument()
    await expect(programme.getByRole("link", { name: "Zobrazit program" })).toHaveAttribute(
      "href",
      `${eventUrl()}/programme`,
    )
  },
}

export const ProgrammePartiallyFilled: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...eventHandlers.detail(
        eventDetailSchema.parse({
          ...OPEN_EVENT,
          terms: OPEN_EVENT.terms.map((term, index) => ({
            ...term,
            programmeItemCount: index === 0 ? 1 : 0,
          })),
        }),
      ),
    )
  },
  play: async ({ canvas }) => {
    const title = await canvas.findByText("Program", { selector: '[data-slot="card-title"]' })
    const programme = within(title.closest<HTMLElement>('[data-slot="card"]')!)
    await expect(await programme.findByText("1", { exact: true })).toBeVisible()
    await expect(programme.getByText("bod programu")).toBeVisible()
    await expect(programme.getByText("Termíny s programem: 1 z 2.")).toBeVisible()
  },
}

/** In Free the meal card names the lock instead of a count; its link still leads to Stravování. */
export const MealsInFree: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...planHandlers.event(FREE_PLAN))
  },
  play: async ({ canvas }) => {
    const title = await canvas.findByText("Stravování", { selector: '[data-slot="card-title"]' })
    const meals = within(title.closest<HTMLElement>('[data-slot="card"]')!)
    await expect(await meals.findByText("Součást Premium")).toBeVisible()
    await expect(meals.queryByText(/strávník/)).not.toBeInTheDocument()
    await expect(meals.getByRole("link", { name: "Zobrazit stravování" })).toBeVisible()
  },
}
