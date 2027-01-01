import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { apiError, apiUrl, failOn, failsOnRefresh, neverAnswer } from "@/screens/msw"
import {
  AT_1024_900,
  AT_1440,
  AT_1920,
  eventUrl,
  fitsTheWindow,
  organizerBackend,
  screenMeta,
  showsHeading,
} from "@/screens/screenMeta"
import { openDialog, refresh, showsText, submitDialog } from "@/screens/steps"

import { paymentHandlers } from "@/features/payments/fixtures/handlers"
import {
  BANK_TRANSACTIONS,
  EMPTY_STATEMENT,
  STATEMENT_CREDITED_ELSEWHERE,
} from "@/features/payments/fixtures/payments"
import { eventPaymentsSchema } from "@/features/registrations/api/eventRegistrationSchemas"
import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import {
  makeEventPayments,
  makeEventWithoutPayments,
  makeRegistrationList,
  makeRegistrationSummary,
} from "@/features/registrations/fixtures/registrations"

const TRANSACTIONS = "/organizations/:organizationId/events/:eventId/bank-transactions"
const REGISTRATIONS = "/organizations/:organizationId/events/:eventId/registrations"
const OVERVIEW = "/organizations/:organizationId/events/:eventId/payments"

const meta = {
  title: "Screens/Event/Payments",
  ...screenMeta,
  args: { url: eventUrl("/payments") },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

type Canvas = StoryContext["canvas"]

const statement = new File(['"ID operace";"Datum";"Objem";"Měna"'], "vypis.csv", {
  type: "text/csv",
})

const makeLongEventPayments = () => {
  const overview = makeEventPayments()
  const firstPayment = overview.payments[0]
  if (!firstPayment) throw new Error("The overview fixture has no payment")
  const longRegistration = {
    ...firstPayment.registration,
    firstName: "Anna Marie Eliška Kristýna",
    lastName: "Nováková-Svobodová s dlouhým příjmením",
  }
  const withLongName = (registration: typeof longRegistration) =>
    registration.id === longRegistration.id ? longRegistration : registration
  return {
    refunds: overview.refunds,
    balances: overview.balances.map((balance) => ({
      ...balance,
      registration: withLongName(balance.registration),
    })),
    payments: overview.payments.map((payment) => ({
      ...payment,
      registration: withLongName(payment.registration),
    })),
  }
}

const makeDensePaymentData = () => {
  const registrations = Array.from({ length: 44 }, (_, index) => {
    const state = index % 4
    const base = makeRegistrationSummary({
      id: `0190c0de-0000-7000-8000-${String(2000 + index).padStart(12, "0")}`,
      receivedAt: `2027-03-${String((index % 28) + 1).padStart(2, "0")}T09:00:00.000Z`,
      firstName: `Účastník ${String(index + 1).padStart(2, "0")}`,
      lastName: index % 3 === 0 ? "Nováková-Svobodová" : `Příjmení ${index + 1}`,
    })
    const paidMinor = state === 0 ? 0 : state === 1 ? 20_000 : state === 2 ? 45_000 : 50_000
    const balanceMinor = 45_000 - paidMinor
    return {
      ...base,
      paidMinor,
      balanceMinor,
      paymentState:
        state === 0
          ? ("unpaid" as const)
          : state === 1
            ? ("partial" as const)
            : state === 2
              ? ("paid" as const)
              : ("overpaid" as const),
    }
  })
  const balances = registrations.map((registration, index) => ({
    registration: {
      id: registration.id,
      firstName: registration.firstName,
      lastName: registration.lastName,
      variableSymbol: String(20001 + index),
    },
    amountDueMinor: 45_000,
    paidMinor: registration.paidMinor,
    refundedMinor: 0,
    balanceMinor: registration.balanceMinor,
    paymentState: registration.paymentState,
  }))
  const payments = registrations.slice(0, 30).map((registration, index) => ({
    id: `0190c0de-0000-7000-8000-${String(3000 + index).padStart(12, "0")}`,
    receivedOn: `2027-03-${String((index % 28) + 1).padStart(2, "0")}`,
    amountMinor: 20_000,
    source: index % 5 === 0 ? ("qr_link" as const) : ("bank_transfer" as const),
    registration: balances[index]?.registration,
  }))
  return {
    registrations: makeRegistrationList(registrations),
    payments: eventPaymentsSchema.parse({ balances, payments, refunds: [] }),
  }
}

const LONG_TRANSACTION_MESSAGE =
  "Platba za účast na letním táboře, včetně dopravy, stravy a doplatku za prodloužený pobyt"

const selectUnmatchedTab = async (canvas: Canvas) => {
  const tab = await canvas.findByRole("tab", { name: /Nespárované transakce/ }, { timeout: 5000 })
  if (tab.getAttribute("aria-selected") !== "true") await userEvent.click(tab)
  await expect(tab).toHaveAttribute("aria-selected", "true")
}

/** Picks a statement through „Import výpisu“. */
const importStatement = async (canvas: Canvas) => {
  await selectUnmatchedTab(canvas)
  await canvas.findByRole("button", { name: "Import výpisu" }, { timeout: 5000 })
  await userEvent.upload(canvas.getByLabelText("Soubor s výpisem"), statement)
}

const checkPaymentsLayout =
  (width: number, height = 900) =>
  async ({ canvas }: Pick<StoryContext, "canvas">) => {
    await expect(window.innerWidth).toBe(width)
    await expect(window.innerHeight).toBe(height)
    const balances = await canvas.findByRole("region", { name: "Tabulka sald přihlášek" })
    await expect(balances).toBeVisible()
    await expect(balances).toHaveAttribute("data-slot", "table-container")
    const search = canvas.getByRole("searchbox", { name: "Hledat účastníka" })
    const status = canvas.getByRole("combobox", { name: "Stav platby" })
    const searchBounds = search.getBoundingClientRect()
    const statusBounds = status.getBoundingClientRect()
    await expect(searchBounds.left).toBeLessThan(statusBounds.left)
    await expect(Math.abs(searchBounds.top - statusBounds.top)).toBeLessThan(1)
    await expect(balances.getBoundingClientRect().width).toBeGreaterThan(900)
    await userEvent.click(canvas.getByRole("tab", { name: "Přijaté platby" }))
    const payments = await canvas.findByRole("region", { name: "Tabulka přijatých plateb" })
    await expect(payments).toBeVisible()
    await expect(payments).toHaveAttribute("data-slot", "table-container")
    await fitsTheWindow()
  }

/** From the selected event's management, Platby opens the import of that event. */
export const OpenFromEvent: Story = {
  args: { url: eventUrl() },
  play: async ({ canvas }) => {
    const navigation = await canvas.findByRole(
      "navigation",
      { name: "Navigace organizace a akce" },
      { timeout: 5000 },
    )
    await userEvent.click(within(navigation).getByRole("link", { name: "Platby" }))
    await showsHeading("Platby")({ canvas })
    await expect(canvas.getByRole("tab", { name: "Přihlášky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await selectUnmatchedTab(canvas)
    await expect(
      await canvas.findByRole("heading", { name: "Nespárované transakce", level: 2 }),
    ).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Import výpisu" })).toBeEnabled()
    await expect(within(navigation).getByRole("link", { name: "Platby" })).toHaveAttribute(
      "aria-current",
      "page",
    )
  },
}

/** A direct link restores the unmatched transactions workspace. */
export const OpenUnmatchedFromUrl: Story = {
  args: { url: eventUrl("/payments?tab=unmatched") },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Nespárované transakce" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(
      await canvas.findByRole("heading", { name: "Nespárované transakce", level: 2 }),
    ).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Import výpisu" })).toBeVisible()
  },
}

export const OpenReceivedPaymentsFromUrl: Story = {
  args: { url: eventUrl("/payments?tab=payments") },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Přijaté platby" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(
      await canvas.findByRole("region", { name: "Tabulka přijatých plateb" }),
    ).toBeVisible()
  },
}

/** Direct links open each peer tab and filters/sorting remain in the URL. */
export const PaymentsTabAndBalanceFilters: Story = {
  args: { url: eventUrl("/payments?tab=registrations") },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Přihlášky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await canvas.findByRole("region", { name: "Tabulka sald přihlášek" })
    const summary = canvas.getByRole("region", { name: "Souhrn plateb celé akce" })
    await expect(within(summary).queryByRole("heading")).not.toBeInTheDocument()
    await expect(
      summary.compareDocumentPosition(canvas.getByRole("tablist", { name: "Platby" })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    const debtButton = within(summary).getByRole("button", { name: "Zobrazit k doplacení" })
    await userEvent.click(debtButton)
    await expect(canvas.getByRole("tab", { name: "Přihlášky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(canvas.getByRole("combobox", { name: "Stav platby" })).toHaveTextContent(
      "K doplacení",
    )
    await expect(
      within(canvas.getByRole("region", { name: "Tabulka sald přihlášek" })).getByRole("row", {
        name: /Jakub Dvořák/,
      }),
    ).toBeVisible()
    await userEvent.type(canvas.getByRole("searchbox", { name: "Hledat účastníka" }), "Jakub")
    await expect(
      within(canvas.getByRole("region", { name: "Tabulka sald přihlášek" })).getByRole("row", {
        name: /Jakub Dvořák/,
      }),
    ).toBeVisible()
    await expect(
      within(canvas.getByRole("region", { name: "Tabulka sald přihlášek" })).queryByRole("row", {
        name: /Anna Nováková/,
      }),
    ).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Zrušit filtr" }))
    await userEvent.click(canvas.getByRole("combobox", { name: "Stav platby" }))
    await userEvent.click(await screen.findByRole("option", { name: "K doplacení" }))
    await expect(
      within(await canvas.findByRole("region", { name: "Tabulka sald přihlášek" })).getByRole(
        "row",
        {
          name: /Jakub Dvořák/,
        },
      ),
    ).toBeVisible()
    await expect(
      within(await canvas.findByRole("region", { name: "Tabulka sald přihlášek" })).getByRole(
        "row",
        { name: /Anna Nováková/ },
      ),
    ).toBeVisible()
    await userEvent.click(canvas.getByRole("combobox", { name: "Stav platby" }))
    await userEvent.click(await screen.findByRole("option", { name: "Všechny" }))
    await canvas.findByRole("region", { name: "Tabulka sald přihlášek" })
    const overpaymentMetric = within(summary).getByRole("article", { name: "Přeplatky" })
    await userEvent.click(within(overpaymentMetric).getByRole("button", { name: "Zobrazit" }))
    const filteredBalances = within(
      await canvas.findByRole("region", { name: "Tabulka sald přihlášek" }),
    )
    await expect(filteredBalances.getByRole("row", { name: /Tomáš Černý/ })).toBeVisible()
    await expect(
      filteredBalances.queryByRole("row", { name: /Jakub Dvořák/ }),
    ).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole("tab", { name: "Přijaté platby" }))
    const paymentsTable = await canvas.findByRole("region", { name: "Tabulka přijatých plateb" })
    const dateHeader = within(paymentsTable).getByRole("columnheader", { name: /Datum/ })
    await userEvent.click(within(dateHeader).getByRole("button"))
    await expect(dateHeader).toHaveAttribute("aria-sort", "ascending")
    const unmatchedMetric = within(summary).getByRole("article", {
      name: "Nespárované transakce",
    })
    await userEvent.click(within(unmatchedMetric).getByRole("button", { name: "Zobrazit" }))
    await expect(canvas.getByRole("tab", { name: /Nespárované transakce/ })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(
      await canvas.findByRole("region", { name: "Tabulka nespárovaných transakcí" }),
    ).toBeVisible()
  },
}

/** Balances of registrations with an obligation and received payments, newest first (S4-09). */
export const PaymentsAndBalances: Story = {
  play: async ({ canvas }) => {
    await showsHeading("Platby")({ canvas })
    const balances = await canvas.findByRole(
      "region",
      { name: "Tabulka sald přihlášek" },
      { timeout: 5000 },
    )
    await expect(balances).toHaveAttribute("data-slot", "table-container")
    await expect(balances).toHaveClass("rounded-md", "border", "border-border", "bg-card")
    await expect(balances.querySelector("thead")).toHaveAttribute("data-variant", "muted")
    await expect(
      within(balances).getByRole("columnheader", { name: "K úhradě celkem" }),
    ).toBeVisible()
    await expect(
      within(balances).getByRole("columnheader", { name: "Zbývá zaplatit" }),
    ).toBeVisible()
    const jakub = within(balances).getByRole("row", { name: /Jakub Dvořák/ })
    const owing = within(jakub).getByText("K doplacení")
    await expect(owing).toBeVisible()
    await expect(owing).toHaveAttribute("data-variant", "destructive-subtle")
    // K úhradě celkem, Zaplaceno and Zbývá zaplatit, as the registration list counts them.
    for (const amount of ["4 500 Kč", "2 000 Kč", "2 500 Kč"]) {
      await expect(within(jakub).getByText(amount)).toBeVisible()
    }
    await expect(within(jakub).getByText("2 500 Kč")).toHaveClass("font-semibold")
    // The overpayment label names the meaning while the raw balance still drives sorting.
    const tomas = within(balances).getByRole("row", { name: /Tomáš Černý/ })
    await expect(
      within(tomas).getByText("Přeplatek", { selector: 'span[data-slot="badge"]' }),
    ).toHaveAttribute("data-variant", "warning")
    await expect(tomas).toHaveTextContent(/Přeplatek\s+500\s*Kč$/)
    const klara = within(balances).getByRole("row", { name: /Klára Procházková/ })
    await expect(within(klara).getByText("Nevyžadována")).toBeVisible()
    const balanceColumn = within(balances)
      .getAllByRole("columnheader")
      .findIndex((header) => header.textContent?.trim() === "Zbývá zaplatit")
    const balanceCell = within(klara).getAllByRole("cell")[balanceColumn]
    if (!balanceCell) throw new Error("Klára's remaining balance cell was not found")
    const mutedBalance = balanceCell.querySelector("span.text-muted-foreground")
    if (!mutedBalance) throw new Error("Klára's zero remaining balance should be muted")
    await expect(mutedBalance).toHaveTextContent("0 Kč")

    await userEvent.click(canvas.getByRole("tab", { name: "Přijaté platby" }))
    const payments = await canvas.findByRole("region", { name: "Tabulka přijatých plateb" })
    await expect(payments).toHaveAttribute("data-slot", "table-container")
    await expect(payments).toHaveClass("rounded-md", "border", "border-border", "bg-card")
    await expect(payments.querySelector("thead")).toHaveAttribute("data-variant", "muted")
    await expect(within(payments).getAllByRole("row")).toHaveLength(5)
    const summary = canvas.getByRole("region", { name: "Souhrn plateb celé akce" })
    await expect(within(summary).queryByRole("heading")).not.toBeInTheDocument()
    await expect(
      await within(summary).findByText("8 000,50 Kč", {}, { timeout: 5000 }),
    ).toBeVisible()
    await expect(within(summary).getByText(/^Celkem k úhradě:/)).toBeVisible()
    await expect(within(summary).getByText("18 000 Kč")).toBeVisible()
    await expect(within(summary).getByText(/^Zaplaceno:/)).toBeVisible()
    await expect(within(summary).getByText("11 500 Kč")).toBeVisible()
    await expect(within(summary).getByText("Zbývá doplatit")).toBeVisible()
    await expect(within(summary).getByText("7 000 Kč")).toBeVisible()
    await expect(within(summary).findByText("Přeplatky")).resolves.toBeVisible()
    await expect(within(payments).getByRole("row", { name: /QR platba/ }).textContent).toContain(
      "Tomáš Černý",
    )
    // A payment opens the detail of its registration.
    const [latest] = makeEventPayments().payments
    if (!latest) throw new Error("The overview fixture has no payment")
    const { registration } = latest
    await expect(
      within(payments).getByRole("link", {
        name: `Přihláška ${registration.firstName} ${registration.lastName}`,
      }),
    ).toHaveAttribute("href", expect.stringContaining(`/registrations/${registration.id}`))

    const coordinates = () => {
      const row = payments.querySelector("tbody tr")
      if (!row) throw new Error("The payments table has no data row")
      const cells = row.querySelectorAll("td")
      const bounds = (element: Element) => {
        const range = element.ownerDocument.createRange()
        range.selectNodeContents(element)
        const rect = range.getBoundingClientRect()
        return { left: rect.left, right: rect.right }
      }
      const text = (cellIndex: number) => {
        const content = cells[cellIndex]?.firstElementChild
        if (!content) throw new Error(`The payments table has no cell ${cellIndex}`)
        return bounds(content)
      }
      const header = (label: string) => bounds(within(payments).getByText(label, { exact: true }))
      return [
        { label: "Datum", header: header("Datum").left, cell: text(0).left },
        {
          label: "Účastník",
          header: header("Účastník").left,
          cell: text(1).left,
        },
        {
          label: "Variabilní symbol",
          header: header("Variabilní symbol").left,
          cell: text(2).left,
        },
        { label: "Částka", header: header("Částka").right, cell: text(3).right },
      ]
    }
    const expectAligned = async (before: ReturnType<typeof coordinates>) => {
      for (const point of coordinates()) {
        const expected = before.find(({ label }) => label === point.label)
        if (!expected) throw new Error(`No initial measurement for ${point.label}`)
        const difference = Math.abs(point.header - point.cell)
        if (difference >= 1) {
          throw new Error(`${point.label} header and cell differ by ${difference}px`)
        }
        await expect(Math.abs(point.header - expected.header)).toBeLessThan(1)
        await expect(Math.abs(point.cell - expected.cell)).toBeLessThan(1)
      }
    }
    const initialCoordinates = coordinates()
    await expectAligned(initialCoordinates)
    const dateHeader = within(payments).getByRole("columnheader", { name: /Datum/ })
    const dateButton = within(dateHeader).getByRole("button")
    await expect(dateHeader).toHaveAttribute("aria-sort", "descending")
    dateButton.focus()
    await userEvent.keyboard("{Enter}")
    await expect(dateHeader).toHaveAttribute("aria-sort", "ascending")
    await expectAligned(initialCoordinates)
    await userEvent.click(dateButton)
    await expect(dateHeader).toHaveAttribute("aria-sort", "descending")
    await expectAligned(initialCoordinates)
  },
}

/** The overview stays within the page frame at each required desktop width. */
export const PaymentsAt1024: Story = {
  globals: AT_1024_900,
  play: checkPaymentsLayout(1024),
}

export const PaymentsAt1024Dark: Story = {
  globals: { ...AT_1024_900, theme: "dark" },
  play: checkPaymentsLayout(1024),
}

export const PaymentsAt1440: Story = {
  globals: AT_1440,
  play: checkPaymentsLayout(1440),
}

export const PaymentsAt1920: Story = {
  globals: AT_1920,
  play: checkPaymentsLayout(1920),
}

export const PaymentsAt1920Dark: Story = {
  globals: { ...AT_1920, theme: "dark" },
  play: checkPaymentsLayout(1920),
}

/** Attached tabs and table surfaces use the dark semantic palette. */
export const PaymentsAt1440Dark: Story = {
  globals: { ...AT_1440, theme: "dark" },
  play: async ({ canvas }) => {
    const balances = within(await canvas.findByRole("region", { name: "Tabulka sald přihlášek" }))
    const owingBadges = balances.getAllByText("K doplacení", {
      selector: 'span[data-slot="badge"]',
    })
    await expect(owingBadges).toHaveLength(2)
    for (const badge of owingBadges) {
      await expect(badge).toHaveAttribute("data-variant", "destructive-subtle")
    }
    await expect(
      balances.getByText("Zaplaceno", { selector: 'span[data-slot="badge"]' }),
    ).toHaveAttribute("data-variant", "success")
    await expect(
      balances.getByText("Přeplatek", { selector: 'span[data-slot="badge"]' }),
    ).toHaveAttribute("data-variant", "warning")
    await expect(
      balances.getByText("Nevyžadována", { selector: 'span[data-slot="badge"]' }),
    ).toHaveAttribute("data-variant", "muted")
    await checkPaymentsLayout(1440)({ canvas })
    await expect(document.documentElement.classList.contains("dark")).toBe(true)
    const overviewTab = canvas.getByRole("tab", { name: "Přihlášky" })
    overviewTab.focus()
    await userEvent.keyboard("{ArrowRight}")
    await expect(canvas.getByRole("tab", { name: "Přijaté platby" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await userEvent.keyboard("{ArrowLeft}")
    await expect(overviewTab).toHaveAttribute("aria-selected", "true")
  },
}

/** Long participant and transaction details remain in their full-width table containers. */
export const LongContent: Story = {
  globals: AT_1440,
  beforeEach: ({ msw }) => {
    const [first, ...rest] = BANK_TRANSACTIONS
    if (!first) throw new Error("The transaction fixture has no first row")
    msw.use(
      ...registrationHandlers.eventPayments(makeLongEventPayments()),
      ...paymentHandlers.transactions([
        {
          ...first,
          counterpartyName: "Spolek pro letní vzdělávací a poznávací tábor",
          message: LONG_TRANSACTION_MESSAGE,
        },
        ...rest,
      ]),
    )
  },
  play: async ({ canvas }) => {
    const longName = "Anna Marie Eliška Kristýna Nováková-Svobodová s dlouhým příjmením"
    const balances = await canvas.findByRole("region", { name: "Tabulka sald přihlášek" })
    await expect(within(balances).getByText(longName)).toBeVisible()
    await userEvent.click(canvas.getByRole("tab", { name: "Přijaté platby" }))
    const payments = await canvas.findByRole("region", { name: "Tabulka přijatých plateb" })
    await expect(within(payments).getByText(longName)).toBeVisible()
    await selectUnmatchedTab(canvas)
    const transactions = canvas.getByRole("region", { name: "Tabulka nespárovaných transakcí" })
    await expect(
      within(transactions).getByText("Spolek pro letní vzdělávací a poznávací tábor"),
    ).toBeVisible()
    await expect(within(transactions).getByText(LONG_TRANSACTION_MESSAGE)).toBeVisible()
    await fitsTheWindow()
  },
}

/** Many participants and payments retain one scrollable table per workspace. */
export const ManyRows: Story = {
  globals: AT_1024_900,
  beforeEach: ({ msw }) => {
    const data = makeDensePaymentData()
    msw.use(...registrationHandlers.eventPayments(data.payments))
    msw.use(http.get(apiUrl(REGISTRATIONS), () => HttpResponse.json(data.registrations)))
  },
  play: async ({ canvas }) => {
    const balances = await canvas.findByRole("region", { name: "Tabulka sald přihlášek" })
    await expect(within(balances).getAllByRole("row")).toHaveLength(45)
    await userEvent.click(canvas.getByRole("tab", { name: "Přijaté platby" }))
    const payments = await canvas.findByRole("region", { name: "Tabulka přijatých plateb" })
    await expect(within(payments).getAllByRole("row")).toHaveLength(31)
    await fitsTheWindow()
  },
}

/** Nothing received yet: the balances are shown; the import is in the section below. */
export const NoPayments: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.eventPayments(makeEventWithoutPayments()))
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("region", { name: "Tabulka sald přihlášek" }),
    ).toBeVisible()
    await userEvent.click(canvas.getByRole("tab", { name: "Přijaté platby" }))
    await showsText("Zatím žádné přijaté platby")
    await selectUnmatchedTab(canvas)
    await expect(canvas.getByRole("button", { name: "Import výpisu" })).toBeEnabled()
  },
}

/** No obligation, received payment, or unmatched transaction: each empty area stays distinct. */
export const NoPaymentObligation: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.eventPayments({ payments: [], refunds: [], balances: [] }))
    msw.use(...paymentHandlers.transactions([]))
    msw.use(http.get(apiUrl(REGISTRATIONS), () => HttpResponse.json(makeRegistrationList([]))))
  },
  play: async ({ canvas }) => {
    await showsText("Zatím nejsou evidované žádné platební povinnosti")
    const summary = canvas.getByRole("region", { name: "Souhrn plateb celé akce" })
    await expect(within(summary).getAllByText("0 Kč").length).toBeGreaterThanOrEqual(3)
    await expect(within(summary).getAllByText("0 přihlášek")).toHaveLength(2)
    await expect(within(summary).getByText("0 transakcí")).toBeVisible()
    await expect(
      within(summary).queryByRole("button", { name: "Zobrazit" }),
    ).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole("tab", { name: "Přijaté platby" }))
    await showsText("Zatím žádné přijaté platby")
    await selectUnmatchedTab(canvas)
    await showsText("Žádné nespárované transakce")
    await expect(canvas.getByRole("button", { name: "Import výpisu" })).toBeEnabled()
  },
}

export const OverviewLoading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", OVERVIEW))
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("status", { name: "Načítání přihlášek" }, { timeout: 5000 }),
    ).toBeVisible()
    await expect(canvas.getByRole("searchbox", { name: "Hledat účastníka" })).toBeVisible()
    await expect(canvas.getByRole("combobox", { name: "Stav platby" })).toBeVisible()
    const summary = canvas.getByRole("region", { name: "Souhrn plateb celé akce" })
    await expect(within(summary).getAllByText("Načítání…").length).toBeGreaterThanOrEqual(3)
    await expect(
      within(summary).queryByRole("button", { name: "Zobrazit" }),
    ).not.toBeInTheDocument()
  },
}

/** A failed first load is not shown as empty and offers a retry. */
export const OverviewLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", OVERVIEW))
  },
  play: async ({ canvas }) => {
    await showsText(/souhrnné údaje se nepodařilo načíst/)
    const summary = canvas.getByRole("region", { name: "Souhrn plateb celé akce" })
    await expect(within(summary).getAllByText("Údaje nejsou dostupné")).toHaveLength(2)
    for (const title of ["Zbývá doplatit", "Přeplatky"]) {
      const metric = within(summary).getByRole("article", { name: title })
      await expect(within(metric).queryByText("0 Kč")).not.toBeInTheDocument()
      await expect(
        within(metric).queryByRole("button", { name: "Zobrazit" }),
      ).not.toBeInTheDocument()
    }
    await expect(
      await canvas.findByRole("region", { name: "Tabulka sald přihlášek" }, { timeout: 5000 }),
    ).toBeVisible()
    await expect(
      canvas.queryByText("Zatím nejsou evidované žádné platební povinnosti"),
    ).not.toBeInTheDocument()
  },
}

/** A failed refresh keeps the last overview and says so. */
export const OverviewRefreshFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failsOnRefresh("get", OVERVIEW, makeEventPayments()))
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("region", { name: "Tabulka sald přihlášek" }, { timeout: 5000 })
    await refresh(canvas)
    await showsText(/Aktualizace se nezdařila/)
    await expect(canvas.getByRole("region", { name: "Tabulka sald přihlášek" })).toBeVisible()
  },
}

/** Transactions pairing by variable symbol left: a mistyped symbol and none (F24). */
export const UnpairedTransactions: Story = {
  play: async ({ canvas }) => {
    await selectUnmatchedTab(canvas)
    await expect(
      await canvas.findByRole("heading", { name: "Nespárované transakce", level: 2 }),
    ).toBeVisible()
    const table = await canvas.findByRole("region", { name: "Tabulka nespárovaných transakcí" })
    await expect(within(table).getByText("Petra Svobodová")).toBeVisible()
    await expect(within(table).getByText("10003")).toBeVisible()
    await expect(
      within(table).getAllByRole("button", { name: /^Přiřadit transakci/ }),
    ).toHaveLength(3)
  },
}

/** An empty queue: nothing waits, the import starts from the section. */
export const NoUnpairedTransactions: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...paymentHandlers.transactions([]))
  },
  play: async ({ canvas }) => {
    await selectUnmatchedTab(canvas)
    await showsText("Žádné nespárované transakce")
    await expect(canvas.getByRole("button", { name: "Import výpisu" })).toBeEnabled()
  },
}

/**
 * The backend around a manual pairing of the first queued transaction (4 500 Kč)
 * with Anna's unpaid registration: either it is paired, or another tab paired it
 * first. Either way it leaves the queue; when paired, the overview has the payment.
 */
const REFUSALS = {
  alreadyPaired: "Transakce už je přiřazená k přihlášce. Načtěte frontu znovu.",
  creditedElsewhere: "Platba je už započtená v jiné akci organizace. Načtěte frontu znovu.",
}

const pairingBackend = (outcome: "paired" | keyof typeof REFUSALS) => {
  const [first, ...rest] = BANK_TRANSACTIONS
  const before = makeEventPayments()
  const [annaBalance, ...otherBalances] = before.balances
  if (!first || !annaBalance) throw new Error("The fixtures lost their first rows")
  const after = {
    refunds: before.refunds,
    payments: [
      {
        id: "0190c0de-0000-7000-8000-000000000806",
        receivedOn: first.bookedOn,
        amountMinor: first.amountMinor,
        source: "bank_transfer" as const,
        registration: annaBalance.registration,
      },
      ...before.payments,
    ],
    balances: [
      { ...annaBalance, paidMinor: 450_000, balanceMinor: 0, paymentState: "paid" as const },
      ...otherBalances,
    ],
  }
  let isPaired = false
  return [
    http.get(apiUrl(TRANSACTIONS), () =>
      HttpResponse.json({ transactions: isPaired ? rest : BANK_TRANSACTIONS }),
    ),
    http.get(apiUrl(OVERVIEW), () =>
      HttpResponse.json(isPaired && outcome === "paired" ? after : before),
    ),
    http.post(apiUrl(`${TRANSACTIONS}/:transactionId/pairing`), () => {
      isPaired = true
      return outcome === "paired"
        ? new HttpResponse(null, { status: 204 })
        : apiError(409, { code: "transaction_already_paired", message: REFUSALS[outcome] })
    }),
  ]
}

/** Opens „Přiřadit“ of the first transaction and returns the dialog. */
const openPairing = async (canvas: Canvas) => {
  await selectUnmatchedTab(canvas)
  return openDialog(canvas, /^Přiřadit transakci 4\s500\sKč/, "Přiřadit transakci")
}

/** Picks a registration in the dialog's combobox by its participant's name. */
const pickRegistration = async (dialog: HTMLElement, name: string) => {
  await userEvent.click(await within(dialog).findByRole("combobox", { name: "Přihláška" }))
  await userEvent.click(await screen.findByRole("option", { name: new RegExp(name) }))
  // The list is modal: the dialog is usable again once it has closed.
  await waitFor(() => expect(dialog).not.toHaveAttribute("aria-hidden"), { timeout: 3000 })
}

/** The organizer picks a registration of the same event and says why. */
export const PairDialog: Story = {
  play: async ({ canvas }) => {
    const dialog = await openPairing(canvas)
    await expect(within(dialog).getByText("Tábor Eliška Svobodová")).toBeVisible()
    await pickRegistration(dialog, "Eliška Svobodová")
    await expect(within(dialog).getByRole("combobox", { name: "Přihláška" })).toHaveTextContent(
      "Eliška Svobodová",
    )
    await userEvent.type(
      within(dialog).getByLabelText("Důvod přiřazení"),
      "Platila matka, VS s překlepem",
    )
  },
}

/** Nothing is sent without a registration and a reason. */
export const PairRequiresReason: Story = {
  play: async ({ canvas }) => {
    const dialog = await openPairing(canvas)
    await submitDialog(dialog, "Přiřadit")
    await expect(await within(dialog).findByText("Vyberte přihlášku.")).toBeVisible()
    await expect(within(dialog).getByText("Uveďte důvod přiřazení.")).toBeVisible()
  },
}

/** A paired transaction leaves the queue and its payment is in the overview. */
export const Paired: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...pairingBackend("paired"))
  },
  play: async ({ canvas }) => {
    const balances = await canvas.findByRole(
      "region",
      { name: "Tabulka sald přihlášek" },
      { timeout: 5000 },
    )
    const anna = within(balances).getByRole("row", { name: /Anna Nováková/ })
    await expect(within(anna).getByText("K doplacení")).toBeVisible()

    const dialog = await openPairing(canvas)
    await pickRegistration(dialog, "Anna Nováková")
    await userEvent.type(within(dialog).getByLabelText("Důvod přiřazení"), "Platila sestra")
    await submitDialog(dialog, "Přiřadit")
    await showsText("Transakce přiřazena k přihlášce Anna Nováková")
    await expect(
      await canvas.findByRole("tab", { name: "Nespárované transakce (2)" }, { timeout: 5000 }),
    ).toBeVisible()
    const table = canvas.getByRole("region", { name: "Tabulka nespárovaných transakcí" })
    await waitFor(() => expect(within(table).queryByText("Petra Svobodová")).toBeNull())
    const summary = canvas.getByRole("region", { name: "Souhrn plateb celé akce" })
    await expect(await within(summary).findByText("3 500,50 Kč")).toBeVisible()
    await expect(within(summary).getByText("2 transakce")).toBeVisible()
    // The resulting balance: the whole price is paid.
    await userEvent.click(canvas.getByRole("tab", { name: "Přihlášky" }))
    await waitFor(() =>
      expect(within(balances).getByRole("row", { name: /Anna Nováková/ })).toHaveTextContent(
        /Zaplaceno.*0\sKč$/,
      ),
    )
  },
}

/** Paired meanwhile, e.g. by another tab: the dialog closes and says so. */
export const PairRefused: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...pairingBackend("alreadyPaired"))
  },
  play: async ({ canvas }) => {
    const dialog = await openPairing(canvas)
    await pickRegistration(dialog, "Anna Nováková")
    await userEvent.type(within(dialog).getByLabelText("Důvod přiřazení"), "Platila sestra")
    await submitDialog(dialog, "Přiřadit")
    await showsText(/Transakce už je přiřazená k přihlášce/)
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    const table = canvas.getByRole("region", { name: "Tabulka nespárovaných transakcí" })
    await waitFor(() => expect(within(table).queryByText("Petra Svobodová")).toBeNull())
  },
}

/**
 * Credited meanwhile in another event of the organization from its copy of the
 * same statement (#573): refused, the queue no longer offers it.
 */
export const PairCreditedElsewhere: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...pairingBackend("creditedElsewhere"))
  },
  play: async ({ canvas }) => {
    const dialog = await openPairing(canvas)
    await pickRegistration(dialog, "Anna Nováková")
    await userEvent.type(within(dialog).getByLabelText("Důvod přiřazení"), "Platila sestra")
    await submitDialog(dialog, "Přiřadit")
    await showsText(/Platba je už započtená v jiné akci organizace/)
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    const table = canvas.getByRole("region", { name: "Tabulka nespárovaných transakcí" })
    await waitFor(() => expect(within(table).queryByText("Petra Svobodová")).toBeNull())
  },
}

/** The registrations to pick from failed to load: retry in the dialog. */
export const PairRegistrationsLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", "/organizations/:organizationId/events/:eventId/registrations"))
  },
  play: async ({ canvas }) => {
    const dialog = await openPairing(canvas)
    await expect(await within(dialog).findByText("Přihlášky se nepodařilo načíst")).toBeVisible()
    await expect(within(dialog).getByRole("button", { name: "Zkusit znovu" })).toBeVisible()
  },
}

export const Loading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", TRANSACTIONS))
  },
  play: async ({ canvas }) => {
    await selectUnmatchedTab(canvas)
    await expect(
      await canvas.findByRole("status", { name: "Načítání transakcí" }, { timeout: 5000 }),
    ).toBeVisible()
  },
}

export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", TRANSACTIONS))
  },
  play: async ({ canvas }) => {
    await selectUnmatchedTab(canvas)
    await showsText("Transakce se nepodařilo načíst")
    await expect(
      await canvas.findByRole("button", { name: "Zkusit znovu" }, { timeout: 5000 }),
    ).toBeVisible()
  },
}

export const Importing: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("post", `${TRANSACTIONS}/import`))
  },
  play: async ({ canvas }) => {
    await importStatement(canvas)
    await expect(await canvas.findByRole("button", { name: "Importuji…" })).toBeDisabled()
  },
}

/** New transactions, one known from before and one outgoing payment skipped. */
export const Imported: Story = {
  play: async ({ canvas }) => {
    await importStatement(canvas)
    await showsText("Výpis byl naimportován")
    await expect(canvas.getByText("Spárováno podle variabilního symbolu")).toBeVisible()
    await expect(canvas.getByText("Již dříve naimportované")).toBeVisible()
    await expect(canvas.getByText("Přeskočené odchozí platby")).toBeVisible()
    await userEvent.click(canvas.getByRole("tab", { name: "Přihlášky" }))
    await expect(canvas.getByRole("tab", { name: "Přihlášky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await selectUnmatchedTab(canvas)
    await expect(canvas.getByText("Výpis byl naimportován")).toBeVisible()
  },
}

/**
 * The organization's statement imported into a second event (#573): a movement
 * credited in the first event is counted, not offered here.
 */
export const ImportedCreditedElsewhere: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...paymentHandlers.import(STATEMENT_CREDITED_ELSEWHERE))
  },
  play: async ({ canvas }) => {
    await importStatement(canvas)
    await showsText("Výpis byl naimportován")
    await expect(canvas.getByText("Už započtené v jiné akci")).toBeVisible()
    await expect(canvas.queryByText("Již dříve naimportované")).toBeNull()
  },
}

/** A statement without its account line: refused, nothing imported (#573). */
export const StatementWithoutAccount: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", `${TRANSACTIONS}/import`, 400, {
        code: "statement_format",
        message:
          "Ve výpisu chybí číslo účtu. Nahrajte celý export pohybů na účtu včetně úvodních řádků.",
      }),
    )
  },
  play: async ({ canvas }) => {
    await importStatement(canvas)
    await showsText("Výpis nebyl naimportován")
    await showsText(/Ve výpisu chybí číslo účtu/)
  },
}

/** The page-level import action works from the overview and reveals its result. */
export const ImportFromOverview: Story = {
  play: async ({ canvas }) => {
    await canvas.findByRole("button", { name: "Import výpisu" }, { timeout: 5000 })
    await userEvent.upload(canvas.getByLabelText("Soubor s výpisem"), statement)
    await showsText("Výpis byl naimportován")
    await expect(canvas.getByRole("tab", { name: /Nespárované transakce/ })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    const unmatched = within(
      canvas.getByRole("region", { name: "Tabulka nespárovaných transakcí" }),
    )
    await expect(unmatched.getAllByRole("row").length).toBe(4)
  },
}

/** A complete pairing still opens the empty unmatched-transactions queue. */
export const ImportedAllPaired: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...paymentHandlers.transactions([]))
    msw.use(
      ...paymentHandlers.import({
        received: 1,
        imported: 1,
        duplicates: 0,
        skippedOutgoing: 0,
        paired: 1,
        creditedElsewhere: 0,
      }),
    )
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Přihlášky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await userEvent.upload(canvas.getByLabelText("Soubor s výpisem"), statement)
    await showsText("Výpis byl naimportován")
    await showsText("Import byl dokončen. Nečekají žádné nespárované transakce.")
    await expect(canvas.getByRole("tab", { name: "Nespárované transakce" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
  },
}

/** A locally refused file does not leave the selected tab. */
export const InvalidLocalFile: Story = {
  play: async ({ canvas }) => {
    await userEvent.upload(
      await canvas.findByLabelText("Soubor s výpisem"),
      new File(["text"], "poznamky.txt", { type: "text/plain" }),
      { applyAccept: false },
    )
    await showsText("Výpis nebyl naimportován")
    await showsText("Vyberte soubor ve formátu CSV.")
    await expect(canvas.getByRole("tab", { name: "Přihlášky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
  },
}

/** An empty statement: zero new transactions. */
export const EmptyStatement: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...paymentHandlers.import(EMPTY_STATEMENT))
  },
  play: async ({ canvas }) => {
    await importStatement(canvas)
    await showsText("Výpis neobsahuje žádné přijaté platby")
    await expect(canvas.getByText("Nové transakce")).toBeVisible()
  },
}

/** A file that is not a statement; nothing is imported. */
export const UnsupportedFile: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", `${TRANSACTIONS}/import`, 400, {
        code: "statement_format",
        message: "Soubor není podporovaný výpis. Nahrajte výpis pohybů na účtu ve formátu CSV.",
      }),
    )
  },
  play: async ({ canvas }) => {
    await importStatement(canvas)
    await showsText("Výpis nebyl naimportován")
    await showsText(/Soubor není podporovaný výpis/)
  },
}

/** An invalid movement: the whole statement is refused, naming the line. */
export const InvalidStatement: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", `${TRANSACTIONS}/import`, 400, {
        code: "statement_invalid",
        message:
          "Řádek 12 výpisu obsahuje neplatnou částku. Výpis nebyl uložen; zkontrolujte soubor a nahrajte ho znovu.",
      }),
    )
  },
  play: async ({ canvas }) => {
    await importStatement(canvas)
    await showsText(/Řádek 12 výpisu obsahuje neplatnou částku/)
  },
}
