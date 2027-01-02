import type { Meta, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { env } from "@/config/env"
import { failOn, failsOnRefresh, neverAnswer } from "@/screens/msw"
import {
  AT_1024_900,
  eventUrl,
  fitsTheWindow,
  organizerBackend,
  screenMeta,
} from "@/screens/screenMeta"
import { openDialog, showsText, submitDialog } from "@/screens/steps"

import { makeEventEconomy } from "@/features/economy/fixtures/economy"
import { economyHandlers } from "@/features/economy/fixtures/handlers"
import { planHandlers } from "@/features/plans/fixtures/handlers"
import { FREE_PLAN } from "@/features/plans/fixtures/plans"

const ECONOMY = "/organizations/:organizationId/events/:eventId/economy"
const PLAN = "/organizations/:organizationId/events/:eventId/plan"

const meta = {
  title: "Screens/Event/Economy",
  ...screenMeta,
  args: { url: eventUrl("/economy") },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend(), ...economyHandlers.backend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

const TIMEOUT = { timeout: 5000 }

/** The amounts written above the columns of the chart, in their order. */
const drawnAmounts = (root: HTMLElement, expected: string[]) =>
  waitFor(
    () =>
      expect(
        [...root.querySelectorAll("[data-column-amount] text")].map((label) =>
          label.textContent?.replace(/\s/g, " "),
        ),
      ).toEqual(expected),
    TIMEOUT,
  )

/** The amount of one column, as the chart gives it to screen readers. */
const charted = (root: HTMLElement, label: string) =>
  within(within(root).getByRole("list", { name: "Porovnání příjmů a výdajů" }))
    .getByText(new RegExp(`^${label}:`))
    .textContent?.replace(/\s/g, " ")

/** The check example: expected 8 000, actual 4 500, expenses 2 000. */
export const Overview: Story = {
  globals: AT_1024_900,
  play: async ({ canvas }) => {
    const summary = await canvas.findByRole("region", { name: "Souhrn ekonomiky akce" }, TIMEOUT)
    const card = (name: string) => within(summary).getByRole("article", { name })
    await expect(within(card("Očekávaný výsledek")).getByText("6 000 Kč")).toBeVisible()
    await expect(within(card("Skutečná bilance")).getByText("2 500 Kč")).toBeVisible()
    await expect(within(card("Zbývá doplatit")).getByText("3 500 Kč")).toBeVisible()
    await expect(
      within(card("Zbývá doplatit")).getByRole("button", { name: "Přejít do Plateb" }),
    ).toBeEnabled()
    const chart = canvas.getByRole("list", { name: "Porovnání příjmů a výdajů" })
    await expect(
      within(chart)
        .getAllByRole("listitem")
        .map((bar) => bar.textContent?.replace(/\s/g, " ")),
    ).toEqual([
      "Očekávané příjmy: 8 000 Kč",
      "Skutečné příjmy po vratkách: 4 500 Kč",
      "Zaplacené výdaje: 2 000 Kč",
    ])
    await drawnAmounts(canvas.getByRole("main"), ["8 000 Kč", "4 500 Kč", "2 000 Kč"])
    // How the actual income came to be, under the chart.
    await expect(canvas.getByText(/^Přijato:/)).toHaveTextContent(/^Přijato:\s5\s000\sKč$/)
    await expect(canvas.getByText(/^Vráceno:/)).toHaveTextContent(/^Vráceno:\s500\sKč$/)
    await expect(within(summary).getAllByRole("article")).toHaveLength(3)
    await expect(
      await canvas.findByRole("region", { name: "Tabulka zaplacených výdajů" }),
    ).toBeVisible()
    await fitsTheWindow()
  },
}

/** On a phone the columns keep their names and amounts without widening the page. */
export const OverviewMobile: Story = {
  globals: { viewport: { value: "mobile390", isRotated: false } },
  play: async ({ canvas }) => {
    await canvas.findByRole("region", { name: "Souhrn ekonomiky akce" }, TIMEOUT)
    await drawnAmounts(canvas.getByRole("main"), ["8 000 Kč", "4 500 Kč", "2 000 Kč"])
    await fitsTheWindow()
  },
}

/** Millions on the narrowest phone: the amounts above the columns stay apart and inside the chart. */
export const LargeAmountsMobile: Story = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  beforeEach: ({ msw }) => {
    msw.use(
      ...economyHandlers.backend(
        [
          {
            id: "0190c0de-0000-7000-8000-000000000904",
            name: "Pronájem",
            amountMinor: 1_000_000_050,
            paidOn: "2027-03-20",
            note: null,
          },
        ],
        {
          expectedIncomeMinor: 1_250_000_000,
          receivedMinor: 1_180_000_000,
          refundedMinor: 0,
          outstandingMinor: 70_000_000,
        },
      ),
    )
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("region", { name: "Souhrn ekonomiky akce" }, TIMEOUT)
    const main = canvas.getByRole("main")
    await waitFor(async () => {
      const labels = [...main.querySelectorAll("[data-column-amount] text")]
      await expect(labels).toHaveLength(3)
      const boxes = labels.map((label) => label.getBoundingClientRect())
      const chart = main.querySelector(".recharts-surface")!.getBoundingClientRect()
      await expect(boxes[0]!.right).toBeLessThanOrEqual(boxes[1]!.left)
      await expect(boxes[1]!.right).toBeLessThanOrEqual(boxes[2]!.left)
      await expect(boxes[0]!.left).toBeGreaterThanOrEqual(chart.left)
      await expect(boxes[2]!.right).toBeLessThanOrEqual(chart.right)
    }, TIMEOUT)
    await fitsTheWindow()
  },
}

export const OverviewDark: Story = {
  globals: { ...AT_1024_900, theme: "dark" },
  play: Overview.play,
}

/** Without expenses the income stays visible and the list offers the first expense. */
export const NoExpenses: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...economyHandlers.backend([]))
  },
  play: async ({ canvas }) => {
    await showsText("Zatím žádné zaplacené výdaje")
    const summary = canvas.getByRole("region", { name: "Souhrn ekonomiky akce" })
    await expect(
      within(within(summary).getByRole("article", { name: "Skutečná bilance" })).getByText(
        "4 500 Kč",
      ),
    ).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Přidat první výdaj" })).toBeEnabled()
  },
}

/** Nothing confirmed or paid: zeros, and a recorded expense gives a negative result with its sign. */
export const NegativeResult: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...economyHandlers.backend(
        [
          {
            id: "0190c0de-0000-7000-8000-000000000903",
            name: "Pronájem",
            amountMinor: 250_000,
            paidOn: "2027-03-20",
            note: null,
          },
        ],
        { expectedIncomeMinor: 0, receivedMinor: 0, refundedMinor: 0, outstandingMinor: 0 },
      ),
    )
  },
  play: async ({ canvas }) => {
    const summary = await canvas.findByRole("region", { name: "Souhrn ekonomiky akce" }, TIMEOUT)
    const balance = within(summary).getByRole("article", { name: "Skutečná bilance" })
    await expect(balance).toHaveTextContent(/[-−]2\s?500\s?Kč/)
    await drawnAmounts(canvas.getByRole("main"), ["0 Kč", "0 Kč", "2 500 Kč"])
    await expect(charted(canvas.getByRole("main"), "Očekávané příjmy")).toBe(
      "Očekávané příjmy: 0 Kč",
    )
  },
}

/** Adding, changing and removing an expense reload the sums from the server. */
export const ManageExpenses: Story = {
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Přidat výdaj", "Přidat výdaj")
    await submitDialog(dialog, "Uložit výdaj")
    await within(dialog).findByText("Zadejte název výdaje.")
    await within(dialog).findByText("Zadejte částku.")

    await userEvent.type(within(dialog).getByLabelText("Název"), "Doprava")
    await userEvent.type(within(dialog).getByLabelText("Částka (Kč)"), "1 000")
    await submitDialog(dialog, "Uložit výdaj")
    await showsText("Výdaj „Doprava“ 1 000 Kč přidán")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), TIMEOUT)
    await waitFor(
      () =>
        expect(charted(canvas.getByRole("main"), "Zaplacené výdaje")).toBe(
          "Zaplacené výdaje: 3 000 Kč",
        ),
      TIMEOUT,
    )
    await drawnAmounts(canvas.getByRole("main"), ["8 000 Kč", "4 500 Kč", "3 000 Kč"])

    await userEvent.click(canvas.getByRole("button", { name: "Odstranit výdaj Doprava" }))
    const confirm = await screen.findByRole("dialog", {}, TIMEOUT)
    await submitDialog(confirm, "Odstranit")
    await waitFor(
      () =>
        expect(charted(canvas.getByRole("main"), "Zaplacené výdaje")).toBe(
          "Zaplacené výdaje: 2 000 Kč",
        ),
      TIMEOUT,
    )
    await drawnAmounts(canvas.getByRole("main"), ["8 000 Kč", "4 500 Kč", "2 000 Kč"])
  },
}

/** A repeat after a lost answer saves one expense: the same submission key. */
export const LostAnswerRetry: Story = {
  beforeEach: ({ msw }) => {
    const keys: string[] = []
    msw.use(
      http.post(
        `${env.VITE_API_URL}/organizations/:organizationId/events/:eventId/expenses`,
        async ({ request }) => {
          const { submissionKey } = (await request.json()) as { submissionKey: string }
          keys.push(submissionKey)
          // The first answer is lost; the second tells whether the key held.
          return keys.length === 1
            ? HttpResponse.error()
            : HttpResponse.json(
                { message: keys[0] === keys[1] ? "Stejný klíč" : "Jiný klíč" },
                { status: 400 },
              )
        },
      ),
    )
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Přidat výdaj", "Přidat výdaj")
    await userEvent.type(within(dialog).getByLabelText("Název"), "Doprava")
    await userEvent.type(within(dialog).getByLabelText("Částka (Kč)"), "1000")
    await submitDialog(dialog, "Uložit výdaj")
    await within(dialog).findByText(/Nevíme, jestli se změna uložila/, {}, TIMEOUT)
    await submitDialog(dialog, "Uložit výdaj")
    await within(dialog).findByText("Stejný klíč", {}, TIMEOUT)
  },
}

/** A refused save keeps the dialog and the typed values and shows no success. */
export const SaveFails: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", "/organizations/:organizationId/events/:eventId/expenses"))
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Přidat výdaj", "Přidat výdaj")
    await userEvent.type(within(dialog).getByLabelText("Název"), "Doprava")
    await userEvent.type(within(dialog).getByLabelText("Částka (Kč)"), "1000")
    await submitDialog(dialog, "Uložit výdaj")
    await within(dialog).findByText(/Nevíme, jestli se změna uložila/)
    await expect(within(dialog).getByLabelText("Název")).toHaveValue("Doprava")
    await expect(within(dialog).getByLabelText("Částka (Kč)")).toHaveValue("1000")
  },
}

/** A failed first load is not shown as zeros. */
export const LoadFails: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", ECONOMY))
  },
  play: async () => {
    await showsText("Ekonomiku akce se nepodařilo načíst")
  },
}

export const Loading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", ECONOMY))
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("status", { name: "Načítání ekonomiky akce" }, TIMEOUT),
    ).toBeVisible()
  },
}

/** A failed refresh keeps the loaded figures and says they are old. */
export const RefreshFails: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failsOnRefresh("get", ECONOMY, makeEventEconomy()))
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("region", { name: "Souhrn ekonomiky akce" }, TIMEOUT)
    await userEvent.click(canvas.getByRole("button", { name: "Aktualizovat" }))
    await showsText(/Data se nepodařilo načíst/)
    await expect(canvas.getByRole("region", { name: "Souhrn ekonomiky akce" })).toBeVisible()
  },
}

/** In Free the page is locked in its place; the dialog leads to Tarif a platby. */
export const Free: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...planHandlers.event(FREE_PLAN), ...planHandlers.free())
  },
  play: async ({ canvas }) => {
    await showsText("Ekonomika a výdaje jsou součástí Premium")
    await expect(canvas.queryByRole("region", { name: "Souhrn ekonomiky akce" })).toBeNull()
    await expect(canvas.queryByRole("button", { name: "Aktualizovat" })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Odemknout Premium" }))
    const dialog = await screen.findByRole("dialog", {}, TIMEOUT)
    const link = within(dialog).getByRole("link", { name: "Vybrat tarif" })
    await expect(link.getAttribute("href")).toContain("section=economy")
  },
}

/** A plan that fails to load is neither Free nor Premium. */
export const PlanLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", PLAN))
  },
  play: async ({ canvas }) => {
    await showsText("Tarif akce se nepodařilo načíst")
    await expect(canvas.queryByText("Ekonomika a výdaje jsou součástí Premium")).toBeNull()
  },
}
