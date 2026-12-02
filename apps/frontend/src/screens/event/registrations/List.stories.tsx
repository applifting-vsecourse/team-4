import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { delay, http, HttpResponse } from "msw"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { apiUrl, failOn, failsOnRefresh, neverAnswer } from "@/screens/msw"
import {
  AT_1024,
  AT_1440,
  AT_1920,
  eventUrl,
  fitsTheWindow,
  organizerBackend,
  screenMeta,
  showsHeading,
} from "@/screens/screenMeta"
import { refresh, showsText } from "@/screens/steps"

import {
  makeRegistrationList,
  makeRegistrationSummary,
  TERM_AUGUST,
  TERM_JULY,
} from "@/features/registrations/fixtures/registrations"

const LIST = "/organizations/:organizationId/events/:eventId/registrations"
const empty = () => [
  http.get(apiUrl(LIST), () =>
    HttpResponse.json({ ...makeRegistrationList(), registrations: [], total: 0 }),
  ),
]

const meta = {
  title: "Screens/Event/Registrations/List",
  ...screenMeta,
  args: { url: eventUrl("/registrations") },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

function textLeft(element: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect().left
}

/** Registrations of an event with filters (S2-11). */
export const Registrations: StoryObj<typeof meta> = {
  play: async (context) => {
    await showsHeading("Seznam přihlášek")(context)
    const { canvas } = context
    const paymentHeader = await canvas.findByRole("columnheader", { name: "Stav platby" })
    await expect(paymentHeader.closest("thead")).toHaveAttribute("data-variant", "muted")
    const paid = canvas.getByText("Zaplaceno", {
      exact: true,
      selector: 'span[data-slot="badge"]',
    })
    const noPayment = canvas.getByText("Bez povinnosti", {
      exact: true,
      selector: 'span[data-slot="badge"]',
    })
    await expect(Math.abs(textLeft(paid) - textLeft(paymentHeader))).toBeLessThanOrEqual(1)
    await expect(Math.abs(textLeft(noPayment) - textLeft(paymentHeader))).toBeLessThanOrEqual(1)
    // The context "Nastavení" opens the event settings at the accommodation rules (#384).
    const settings = canvas.getAllByRole("link", { name: "Nastavení" })
    await expect(
      settings
        .map((link) => link.getAttribute("href"))
        .filter((href) => href?.endsWith("/settings#accommodation-rules-heading")),
    ).toHaveLength(1)
  },
}

type Story = StoryObj<typeof meta>

const LONG_NAME = "Maximilián Alexandr Procházka-Dvořáček"
const longContent = () => [
  http.get(apiUrl(LIST), () =>
    HttpResponse.json(
      makeRegistrationList([
        ...makeRegistrationList().registrations,
        makeRegistrationSummary({
          id: "0190c0de-0000-7000-8000-000000000099",
          firstName: "Maximilián Alexandr",
          lastName: "Procházka-Dvořáček",
          email: "maximilian.alexandr.prochazka-dvoracek@velmi-dlouha-domena-oddilu.example.cz",
          // The longest status label, „Čeká na rozhodnutí organizátora“.
          terms: [{ ...TERM_JULY, status: "pending" }, TERM_AUGUST],
          amountDueMinor: 12_450_000,
          paidMinor: 150_000,
          balanceMinor: 12_300_000,
          paymentState: "partial",
        }),
      ]),
    ),
  ),
]

/**
 * Name, statuses, the remaining amount and the row's menu are in view without scrolling
 * the table or the page sideways (S5-T07).
 */
async function readsLongRow({ canvas }: Pick<StoryContext, "canvas">) {
  const [row] = await canvas.findAllByRole("link", { name: `Přihláška ${LONG_NAME}` })
  await expect(row).toBeVisible()
  await expect(canvas.getAllByText("123 000 Kč")[0]).toBeVisible()
  const box = canvas.getByRole("table").parentElement!
  await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
  const [menu] = canvas.getAllByRole("button", { name: `Akce přihlášky ${LONG_NAME}` })
  await expect(menu!.getBoundingClientRect().right).toBeLessThanOrEqual(
    box.getBoundingClientRect().right,
  )
  await fitsTheWindow()
}

/** At 1024 px: name, statuses, the remaining amount and the row's menu with long content. */
export const LongContentAt1024: Story = {
  globals: AT_1024,
  beforeEach: ({ msw }) => {
    msw.use(...longContent())
  },
  play: readsLongRow,
}

/** At 1440 px in the dark theme, with long content. */
export const LongContentAt1440Dark: Story = {
  globals: { ...AT_1440, theme: "dark" },
  beforeEach: ({ msw }) => {
    msw.use(...longContent())
  },
  play: readsLongRow,
}

/** At 1920 px the filters keep a narrow panel and the added width goes to the table. */
export const LongContentAt1920: Story = {
  globals: AT_1920,
  beforeEach: ({ msw }) => {
    msw.use(...longContent())
  },
  play: async ({ canvas }) => {
    await readsLongRow({ canvas })
    const filters = canvas
      .getByRole("searchbox", { name: "Hledat účastníka" })
      .closest('[data-slot="card"]')!
    const table = canvas.getByRole("table")
    await expect(filters.getBoundingClientRect().width).toBeLessThanOrEqual(240)
    await expect(table.getBoundingClientRect().width).toBeGreaterThan(1300)
  },
}

/** One attendee signed up for both event terms: a row in each term's group (G). */
export const AttendeeOnBothTerms: Story = {
  play: async ({ canvas }) => {
    const links = await canvas.findAllByRole("link", { name: /^Přihláška / })
    await expect(links).toHaveLength(2)
    await expect(canvas.getAllByRole("columnheader", { name: /přihláška/ })).toHaveLength(2)
    await expect(canvas.getAllByText("2 500 Kč")).toHaveLength(2)
  },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(LIST), () =>
        HttpResponse.json(
          makeRegistrationList([
            makeRegistrationSummary({
              terms: [TERM_JULY, TERM_AUGUST],
              amountDueMinor: 450_000,
              paidMinor: 200_000,
              balanceMinor: 250_000,
              paymentState: "partial",
            }),
          ]),
        ),
      ),
    )
  },
}

export const Loading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", LIST))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("status", { name: "Načítání přihlášek" })).toBeVisible()
  },
}

/**
 * Another filter is loading: the previous rows stay, so the page does not
 * shrink and move the organizer away from the filters (S4-01).
 */
export const SwitchingFilter: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      // Only the filtered list never answers; the unfiltered one falls through.
      http.get(apiUrl(LIST), async ({ request }) => {
        if (!new URL(request.url).searchParams.has("termId")) return undefined
        await delay("infinite")
      }),
    )
  },
  play: async (context) => {
    await showsHeading("Seznam přihlášek")(context)
    const { canvas } = context
    const [row] = await canvas.findAllByRole("row", { name: /Zaplaceno|Bez povinnosti/ })
    const term = within(canvas.getByRole("radiogroup", { name: "Termín" }))
    await userEvent.click(term.getByRole("radio", { name: "Turnus 1" }))
    // The filter is applied while its rows are still on the way.
    await waitFor(() => expect(term.getByRole("radio", { name: "Turnus 1" })).toBeChecked())
    await expect(row).toBeVisible()
  },
}

export const NoRegistrations: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...empty())
  },
  play: () => showsText("Tato akce zatím nemá žádné přihlášky"),
}

/** Filters from the URL match nothing: the way back to all registrations. */
export const NoMatch: Story = {
  args: { url: eventUrl("/registrations?status=waitlisted") },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(LIST), () =>
        HttpResponse.json({ ...makeRegistrationList(), registrations: [] }),
      ),
    )
  },
  play: () => showsText("Žádná přihláška neodpovídá filtrům"),
}

export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", LIST))
  },
  play: () => showsText("Data se nepodařilo načíst"),
}

export const RefreshFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failsOnRefresh("get", LIST, makeRegistrationList()))
  },
  play: async (context) => {
    await showsHeading("Seznam přihlášek")(context)
    await refresh(context.canvas)
    await showsText(/Zobrazené údaje jsou z posledního úspěšného načtení/)
  },
}
