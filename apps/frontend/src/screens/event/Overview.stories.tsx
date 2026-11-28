import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, waitFor, within } from "storybook/test"

import { env } from "@/config/env"
import { failOn, neverAnswer } from "@/screens/msw"
import { eventUrl, organizerBackend, screenMeta, showsHeading } from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { eventDetailSchema, eventTermSchema } from "@/features/events/api/eventSchemas"
import { DRAFT_EVENT, OPEN_EVENT } from "@/features/events/fixtures/events"
import { eventHandlers } from "@/features/events/fixtures/handlers"
import { ORGANIZATION } from "@/features/organizations/fixtures/organizations"
import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import { makeEventOverview } from "@/features/registrations/fixtures/registrations"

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

const T1 = "0190c0de-0000-7000-8000-000000000101"
const T2 = "0190c0de-0000-7000-8000-000000000102"
const region = (canvas: StoryContext["canvas"], name: string) =>
  within(canvas.getByRole("region", { name }))

/**
 * Management of one event with open registration (S2-04) and its overview
 * (F36): someone waits for the evaluation and a confirmed person has no room
 * in Turnus 1; the four parts link to where each thing is handled.
 */
export const Overview: StoryObj<typeof meta> = {
  play: async (context) => {
    const { canvas } = context
    await showsHeading("Letní tábor Modrá Hora 2027")(context)
    await expect(canvas.queryByRole("navigation", { name: "Části akce" })).not.toBeInTheDocument()

    const toDo = within(await canvas.findByRole("region", { name: "K vyřízení" }))
    await expect(
      toDo.getByRole("link", { name: /Čeká na vyhodnocení · Turnus 1/ }),
    ).toHaveAttribute("href", `${eventUrl()}/registrations?view=evaluation&evaluationTerm=${T1}`)
    await expect(toDo.getByRole("link", { name: /Bez pokoje · Turnus 1/ })).toHaveAttribute(
      "href",
      `${eventUrl()}/rooms?tab=split&term=${T1}`,
    )
    // Only non-zero counts: no requests, nothing for Turnus 2.
    await expect(toDo.getAllByRole("link")).toHaveLength(2)

    const registrations = region(canvas, "Přihlášky")
    await expect(registrations.getByText("Přihlášené osoby").nextElementSibling).toHaveTextContent(
      "4",
    )
    await expect(
      registrations.getByRole("link", { name: "Přihlášky termínu Turnus 2" }),
    ).toHaveAttribute("href", `${eventUrl()}/registrations?termId=${T2}`)

    const accommodation = region(canvas, "Ubytování")
    await expect(accommodation.getByRole("row", { name: /Turnus 1/ })).toHaveTextContent(
      /Turnus 1\s*20\s*4\s*2\s*1\s*1/,
    )
    await expect(
      accommodation.getByRole("link", { name: "Obsazenost termínu Turnus 1" }),
    ).toHaveAttribute("href", `${eventUrl()}/rooms?tab=occupancy&term=${T1}`)

    const payments = region(canvas, "Platby")
    await expect(payments.getByText("Přijato").nextElementSibling).toHaveTextContent("7 500 Kč")
    await expect(payments.getByText("Zbývá zaplatit").nextElementSibling).toHaveTextContent(
      "4 500 Kč",
    )
    await expect(payments.getByRole("link", { name: "Zobrazit nezaplacené" })).toHaveAttribute(
      "href",
      `${eventUrl()}/registrations?payment=unpaid`,
    )
    await expect(payments.getByRole("link", { name: "Zobrazit platby a salda" })).toHaveAttribute(
      "href",
      `${eventUrl()}/payments`,
    )
  },
}

/** Requests of participants wait for a decision: the first thing to handle. */
export const PendingRequests: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.eventOverview(makeEventOverview({ pendingRequestCount: 3 })))
  },
  play: async ({ canvas }) => {
    const toDo = within(await canvas.findByRole("region", { name: "K vyřízení" }))
    const requests = await toDo.findByRole("link", { name: /Žádosti o změnu/ })
    await expect(requests).toHaveTextContent("3")
    await expect(requests).toHaveAttribute("href", `${eventUrl()}/registrations?view=approvals`)
  },
}

/**
 * One person confirmed on both terms with a saved room only in Turnus 1: one
 * person, two confirmed participations, "Bez pokoje" only in Turnus 2.
 */
export const OnePersonOnTwoTerms: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    const [first, second] = makeEventOverview().terms
    if (!first || !second) throw new Error("The overview fixture has two terms")
    const empty = { confirmed: 1, pending: 0, waitlisted: 0, placed: 0, unplaced: 1 }
    msw.use(
      ...registrationHandlers.eventOverview(
        makeEventOverview({
          peopleCount: 1,
          confirmedTotal: 2,
          pendingTotal: 0,
          waitlistedTotal: 0,
          terms: [
            { ...first, ...empty, placed: 1, unplaced: 0 },
            { ...second, ...empty },
          ],
          payments: {
            receivedMinor: 0,
            debtMinor: 900_000,
            paidCount: 0,
            partialCount: 0,
            unpaidCount: 1,
          },
        }),
      ),
    )
  },
  play: async ({ canvas }) => {
    const toDo = within(await canvas.findByRole("region", { name: "K vyřízení" }))
    await expect(toDo.getAllByRole("link")).toHaveLength(1)
    await expect(toDo.getByRole("link", { name: /Bez pokoje · Turnus 2/ })).toBeVisible()
    const registrations = region(canvas, "Přihlášky")
    await expect(registrations.getByText("Přihlášené osoby").nextElementSibling).toHaveTextContent(
      "1",
    )
    await expect(registrations.getByText("Potvrzené účasti").nextElementSibling).toHaveTextContent(
      "2",
    )
  },
}

/**
 * An active registration paid 1 000 Kč and a cancelled one 2 000 Kč: 3 000 Kč
 * received, one registration counted.
 */
export const PaymentOfCancelledRegistration: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.eventOverview(
        makeEventOverview({
          peopleCount: 1,
          payments: {
            receivedMinor: 300_000,
            debtMinor: 350_000,
            paidCount: 0,
            partialCount: 1,
            unpaidCount: 0,
          },
        }),
      ),
    )
  },
  play: async ({ canvas }) => {
    const payments = within(await canvas.findByRole("region", { name: "Platby" }))
    await expect(payments.getByText("Přijato").nextElementSibling).toHaveTextContent("3 000 Kč")
    await expect(payments.getByText("Částečně zaplaceno").nextElementSibling).toHaveTextContent("1")
  },
}

/** Nothing to handle and no registrations yet: zeros and a calm line. */
export const AllHandled: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    const terms = makeEventOverview().terms.map((term) => ({
      ...term,
      confirmed: 0,
      pending: 0,
      waitlisted: 0,
      placed: 0,
      unplaced: 0,
    }))
    msw.use(
      ...registrationHandlers.eventOverview(
        makeEventOverview({
          peopleCount: 0,
          confirmedTotal: 0,
          pendingTotal: 0,
          waitlistedTotal: 0,
          terms,
          payments: {
            receivedMinor: 0,
            debtMinor: 0,
            paidCount: 0,
            partialCount: 0,
            unpaidCount: 0,
          },
        }),
      ),
    )
  },
  play: async ({ canvas }) => {
    const toDo = within(await canvas.findByRole("region", { name: "K vyřízení" }))
    await expect(toDo.getByText("Vše vyřízeno")).toBeVisible()
    await expect(toDo.getByText("Žádné žádosti nečekají na rozhodnutí.")).toBeVisible()
    await expect(toDo.queryByRole("link")).not.toBeInTheDocument()
    await expect(
      region(canvas, "Přihlášky").getByText("Přihlášené osoby").nextElementSibling,
    ).toHaveTextContent("0")
  },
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

export const OverviewLoading: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", `${EVENT}/overview`))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("status", { name: "Načítání přehledu" })).toBeVisible()
    // Neither zeros nor a calm state while loading.
    await expect(canvas.queryByText("Vše vyřízeno")).not.toBeInTheDocument()
  },
}

export const OverviewLoadFailed: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", `${EVENT}/overview`))
  },
  play: async ({ canvas }) => {
    await showsText("Přehled se nepodařilo načíst")
    await expect(canvas.getByRole("button", { name: /Zkusit znovu/ })).toBeVisible()
    await expect(canvas.queryByText("Vše vyřízeno")).not.toBeInTheDocument()
  },
}

/** Open without a term: none can be added any more. */
export const OpenWithoutTerms: StoryObj<typeof meta> = {
  beforeEach: ({ msw }) => {
    msw.use(...eventHandlers.detail({ ...OPEN_EVENT, terms: [] }))
  },
  play: async () => {
    await showsText("Od otevření přihlašování jsou termíny zamčené, nový termín už nelze přidat.")
  },
}

export const EventUnavailable: StoryObj<typeof meta> = {
  args: { url: `/organizations/${ORGANIZATION.id}/events/0190c0de-0000-7000-8000-000000000999` },
  play: () => showsText("Záznam není dostupný"),
}
