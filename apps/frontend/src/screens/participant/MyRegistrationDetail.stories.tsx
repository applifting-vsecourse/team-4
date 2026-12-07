import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { failOn, failsOnRefresh, neverAnswer } from "@/screens/msw"
import { screenMeta, showsHeading } from "@/screens/screenMeta"
import { refresh, showsText } from "@/screens/steps"

import { participantPlacementHandlers } from "@/features/accommodation/fixtures/participantPlacements"
import { participantHandlers } from "@/features/participant-access/fixtures/handlers"
import { programmeHandlers } from "@/features/programme/fixtures/handlers"
import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import {
  AVAILABLE_TERMS,
  OWN_REGISTRATION,
  SETTLED_REGISTRATION,
} from "@/features/registrations/fixtures/participantRegistrations"
import { NO_QUESTIONS } from "@/features/registrations/fixtures/questions"
import {
  CANCEL_ALL_SUMMARY,
  HEALTH_CLEARED_SUMMARY,
  makeChangePreview,
  makeOwnChange,
  MOVE_SUMMARY,
} from "@/features/registrations/fixtures/registrationChanges"
import { NO_WISHES } from "@/features/registrations/fixtures/roommateWishes"

const DETAIL = "/participant/registrations/:registrationId"
const CHANGES = `${DETAIL}/changes`
const PROGRAMME = `${DETAIL}/terms/:termId/programme`
const EVENT = OWN_REGISTRATION.event.name
const MOBILE = { viewport: { value: "mobile", isRotated: false } }

const meta = {
  title: "Screens/Participant/MyRegistrationDetail",
  ...screenMeta,
  args: { url: `/my-registrations/${OWN_REGISTRATION.id}` },
  beforeEach: ({ msw }) => {
    msw.use(
      ...participantHandlers.signedIn(),
      ...registrationHandlers.own(),
      ...registrationHandlers.roommateWishes(),
      ...programmeHandlers.participant(),
      // The detail shows the rooms of its confirmed terms (S4-02).
      ...participantPlacementHandlers(),
    )
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

const checkParticipantProgramme: NonNullable<Story["play"]> = async ({ canvas }) => {
  await showsHeading(EVENT)({ canvas })
  await userEvent.click(await canvas.findByRole("tab", { name: "Program" }))
  const termTabs = within(await canvas.findByRole("tablist", { name: "Termín programu" }))
  const term = termTabs.getByRole("tab", { name: "Turnus 1" })
  const unconfirmedTerm = termTabs.getByRole("tab", { name: "Turnus 2" })
  await expect(term).toHaveAttribute("aria-selected", "true")
  await expect(canvas.queryByRole("button", { name: /Zobrazit program/ })).not.toBeInTheDocument()

  const day = await canvas.findByRole("button", { name: /Neděle 4\. 7\. 2027/ })
  const nextDay = await canvas.findByRole("button", { name: /Pondělí 5\. 7\. 2027/ })
  await expect(day).toHaveAttribute("aria-expanded", "true")
  await expect(canvas.getByText("Příjezd a ubytování")).toBeVisible()
  await expect(canvas.getByText("Společná večeře")).toBeVisible()
  await expect(nextDay).toHaveAttribute("aria-expanded", "false")
  await expect(canvas.queryByText("Výlet na rozhlednu")).not.toBeInTheDocument()
  await expect(canvas.queryByRole("button", { name: "Přidat položku" })).not.toBeInTheDocument()

  nextDay.focus()
  await userEvent.keyboard("{Enter}")
  await expect(nextDay).toHaveAttribute("aria-expanded", "true")
  await expect(canvas.getByText("Výlet na rozhlednu")).toBeVisible()
  await expect(day).toHaveAttribute("aria-expanded", "true")

  await userEvent.click(unconfirmedTerm)
  await showsText("Program je dostupný až po potvrzení účasti v tomto termínu.")

  const sectionTabListElement = await canvas.findByRole("tablist", {
    name: "Části přihlášky",
  })
  const sectionTabList = within(sectionTabListElement)
  const programTab = sectionTabList.getByRole("tab", { name: "Program" })
  programTab.focus()
  await userEvent.keyboard("{ArrowRight}{ArrowRight}")

  const historyTab = sectionTabList.getByRole("tab", { name: "Historie" })
  await expect(historyTab).toHaveAttribute("aria-selected", "true")
  await expect(historyTab).toHaveFocus()

  const tabScrollport = sectionTabListElement.parentElement
  if (tabScrollport) {
    await expect(getComputedStyle(tabScrollport).scrollbarWidth).toBe("none")
    const cue = tabScrollport.nextElementSibling
    if (cue instanceof HTMLElement && getComputedStyle(cue).display !== "none") {
      await expect(historyTab.getBoundingClientRect().right).toBeLessThanOrEqual(
        cue.getBoundingClientRect().left + 1,
      )
    }
  }

  await userEvent.keyboard("{Home}")
  const stayTab = sectionTabList.getByRole("tab", { name: "Pobyt" })
  await expect(stayTab).toHaveAttribute("aria-selected", "true")
  await expect(stayTab).toHaveFocus()
}

/** One own registration with payment instructions, payments and the programme of the confirmed term (S2-14, F65). */
export const MyRegistrationDetail: Story = {
  play: checkParticipantProgramme,
}

/** Participant calendar on mobile with the light palette. */
export const ProgrammeMobile: Story = {
  globals: { ...MOBILE, theme: "light" },
  play: checkParticipantProgramme,
}

/** Participant calendar on desktop with the dark palette. */
export const ProgrammeDark: Story = {
  globals: { theme: "dark" },
  play: checkParticipantProgramme,
}

/** Participant calendar on mobile with the dark palette. */
export const ProgrammeMobileDark: Story = {
  globals: { ...MOBILE, theme: "dark" },
  play: checkParticipantProgramme,
}

export const Loading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", DETAIL))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("status", { name: "Načítání přihlášky" })).toBeVisible()
  },
}

/** Paid in full, nothing more to pay and no QR. */
export const Settled: Story = {
  args: { url: `/my-registrations/${SETTLED_REGISTRATION.id}` },
  play: async (context) => {
    await showsHeading(SETTLED_REGISTRATION.event.name)(context)
    await userEvent.click(await context.canvas.findByRole("tab", { name: "Platby" }))
    await expect(
      context.canvas.queryByRole("link", { name: "Otevřít platbu" }),
    ).not.toBeInTheDocument()
  },
}

/** A payment made through the QR link is marked in the history. */
export const PaidByQr: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownRegistration({
        ...OWN_REGISTRATION,
        payments: [
          ...OWN_REGISTRATION.payments,
          {
            id: "0190c0de-0000-7000-8000-000000000503",
            receivedOn: "2027-03-20",
            amountMinor: 100_000,
            source: "qr_link",
          },
        ],
      }),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Platby" }))
    await expect(
      await canvas.findByText("Přijaté platby", { selector: '[data-slot="card-title"]' }),
    ).toBeVisible()
    await expect(await canvas.findByText("QR platba")).toBeVisible()
  },
}

/** A pending request is shown; management stays available for confirmed roommate wishes. */
export const RequestPending: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownChanges([makeOwnChange()]),
      ...registrationHandlers.ownRegistration({ ...OWN_REGISTRATION, canChange: false }),
    )
  },
  play: async ({ canvas }) => {
    await showsText("Čeká na schválení")
    await expect(canvas.getByRole("link", { name: "Upravit přihlášku" })).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "Zrušit účast" })).not.toBeInTheDocument()
    await userEvent.click(await canvas.findByRole("tab", { name: "Údaje přihlášky" }))
    await expect(
      within(await canvas.findByRole("list", { name: "Vybraní spolubydlící" })).getByText(
        "Barbora Kučerová",
      ),
    ).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "Upravit výběr" })).not.toBeInTheDocument()
  },
}

/** Stage wishes, review them with the registration, then return without saving. */
export const ManageRoommates: Story = {
  tags: ["!dev"],
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.roommateWishes(NO_WISHES))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("link", { name: "Upravit přihlášku" }))
    await showsText("Upravit přihlášku")
    await userEvent.click(await canvas.findByRole("button", { name: "Vybrat spolubydlící" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Výběr spolubydlících" }))
    const search = dialog.getByPlaceholderText("Hledat účastníka…")
    await userEvent.type(search, "Nov")
    await userEvent.click(dialog.getByRole("checkbox", { name: "Eliška Novotná" }))
    await userEvent.clear(search)
    await userEvent.type(search, "Horák")
    await userEvent.click(dialog.getByRole("checkbox", { name: "Adéla Horáková" }))
    await userEvent.click(dialog.getByRole("button", { name: "Použít výběr" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Zkontrolovat změny" }))
    const review = within(await screen.findByRole("dialog", { name: "Kontrola změn přihlášky" }))
    const roommateRow = await review.findByRole("row", { name: /Spolubydlící.*Eliška Novotná/ })
    await waitFor(() => expect(roommateRow).toBeVisible())
    await expect(roommateRow).toHaveTextContent(/Eliška Novotná/)
    await userEvent.click(review.getByRole("button", { name: "Zpět k úpravám" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await userEvent.click(await canvas.findByRole("button", { name: "Zpět bez uložení" }))
    const leaveWarning = within(
      await screen.findByRole("dialog", { name: "Změny ještě nejsou uložené" }),
    )
    await userEvent.click(await leaveWarning.findByRole("button", { name: "Odejít bez uložení" }))
    const sections = within(await canvas.findByRole("tablist", { name: "Části přihlášky" }))
    await userEvent.click(await sections.findByRole("tab", { name: "Údaje přihlášky" }))
    await expect(canvas.getByText("Zatím nemáte nikoho vybraného.")).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "Upravit výběr" })).not.toBeInTheDocument()
  },
}

export const RequestApproved: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownChanges([
        makeOwnChange({ status: "approved", decidedAt: "2027-03-12T08:30:00.000Z" }),
      ]),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
    await showsText("Historie změn (1)")
    await showsText(/· Schváleno$/)
  },
}

const changeWithLongValues = makeOwnChange({
  status: "applied",
  kinds: ["data", "move"],
  decidedAt: "2027-03-12T08:30:00.000Z",
  summary: {
    ...MOVE_SUMMARY,
    values: [
      { field: "phone", original: "+420 601 009 001", proposed: "+420 601 000 001" },
      {
        field: "firstName",
        original: "Jana s mimořádně dlouhým jménem, které se musí zalomit",
        proposed: "Jana Nová",
      },
    ],
    answers: [
      {
        questionId: "0190c0de-0000-7000-8000-000000000910",
        question: "Kontaktní e-mail",
        original: null,
        proposed: {
          optionId: "0190c0de-0000-7000-8000-000000000911",
          label: `${"velmi-dlouha-adresa-".repeat(7)}@example.com`,
        },
      },
    ],
  },
})

const checkMobileChangedValues: NonNullable<Story["play"]> = async ({ canvas, canvasElement }) => {
  await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
  const history = within(await canvas.findByRole("tabpanel", { name: "Historie" }))
  await expect(history.getByText("Telefon", { selector: "p" })).toBeVisible()
  await expect(history.getByText("+420 601 009 001", { selector: "dd" })).toBeVisible()
  await expect(history.getByText("+420 601 000 001", { selector: "dd" })).toHaveClass("font-medium")
  await expect(
    history.getByText("Jana s mimořádně dlouhým jménem, které se musí zalomit", {
      selector: "dd",
    }),
  ).toBeVisible()
  await expect(
    history.getByText(`${"velmi-dlouha-adresa-".repeat(7)}@example.com`, { selector: "dd" }),
  ).toBeVisible()
  await expect(history.getByText("Neuvedeno", { selector: "dd" })).toBeVisible()
  const waitlistStatus = history
    .getAllByRole("definition")
    .find((definition) => definition.textContent === "Náhradník")
  await expect(waitlistStatus).toBeVisible()
  await expect(history.getByText("K úhradě za potvrzené termíny", { selector: "p" })).toBeVisible()
  await expect(history.queryByRole("table")).not.toBeInTheDocument()

  const viewport = canvasElement.ownerDocument.defaultView!
  await expect(viewport.document.documentElement.scrollWidth).toBeLessThanOrEqual(
    viewport.innerWidth,
  )
  const values = history.getByText(`${"velmi-dlouha-adresa-".repeat(7)}@example.com`, {
    selector: "dd",
  })
  await expect(values.getBoundingClientRect().right).toBeLessThanOrEqual(viewport.innerWidth)
}

const checkDesktopChangedValues: NonNullable<Story["play"]> = async ({ canvas }) => {
  await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
  const history = within(await canvas.findByRole("tabpanel", { name: "Historie" }))
  const tables = history.getAllByRole("table")
  await expect(tables).toHaveLength(3)
  for (const table of tables) await expect(table).toBeVisible()
  await expect(history.queryByRole("definition")).not.toBeInTheDocument()
  await expect(history.getByText("+420 601 000 001", { selector: "span" })).toBeVisible()
}

/** Changed fields, a long answer, an empty value, terms and amounts at 360 px. */
export const ChangedValuesMobile: Story = {
  globals: { ...MOBILE, theme: "light" },
  beforeEach: ({ msw }) => msw.use(...registrationHandlers.ownChanges([changeWithLongValues])),
  play: checkMobileChangedValues,
}

/** The same history blocks remain readable in the dark palette. */
export const ChangedValuesMobileDark: Story = {
  ...ChangedValuesMobile,
  globals: { ...MOBILE, theme: "dark" },
}

/** The participant history remains a semantic comparison table on desktop. */
export const ChangedValuesDesktop: Story = {
  globals: { viewport: { value: "organizer1024" }, theme: "light" },
  beforeEach: ({ msw }) => msw.use(...registrationHandlers.ownChanges([changeWithLongValues])),
  play: checkDesktopChangedValues,
}

/** A cleared health note: the history says so, never what it said (#561). */
export const HealthClearedInHistory: Story = {
  globals: { viewport: { value: "organizer1024" }, theme: "light" },
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownRegistration({
        ...OWN_REGISTRATION,
        needs: { ...OWN_REGISTRATION.needs, health: "" },
      }),
      ...registrationHandlers.ownChanges([
        makeOwnChange({
          status: "applied",
          kinds: ["data"],
          summary: HEALTH_CLEARED_SUMMARY,
          decidedAt: "2027-03-12T08:30:00.000Z",
        }),
      ]),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
    const history = within(await canvas.findByRole("tabpanel", { name: "Historie" }))
    const table = within(history.getByRole("table"))
    const row = (await table.findByText("Zdravotní omezení")).closest("tr")!
    await expect(row).toHaveTextContent("Uvedeno")
    await expect(row).toHaveTextContent("Smazáno")
    await expect(canvas.queryByText(/inhalátor/)).not.toBeInTheDocument()
    await expect(history.getByRole("table")).toBeVisible()
  },
}

export const RequestRejected: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownChanges([
        makeOwnChange({ status: "rejected", decidedAt: "2027-03-12T08:30:00.000Z" }),
      ]),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
    await showsText("Historie změn (1)")
    await showsText(/· Zamítnuto$/)
  },
}

/** The participant left one term: it stays listed as cancelled, without a programme. */
export const TermCancelled: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownRegistration({
        ...OWN_REGISTRATION,
        terms: OWN_REGISTRATION.terms.map((term, index) =>
          index === 1 ? { ...term, status: "cancelled" } : term,
        ),
      }),
    )
  },
  play: async (context) => {
    await showsHeading(EVENT)(context)
    await expect(
      context.canvas.queryByText("Program je dostupný až po potvrzení účasti v tomto termínu."),
    ).not.toBeInTheDocument()
  },
}

const OWNED_WITHOUT_PAYMENT = {
  ...OWN_REGISTRATION,
  paidMinor: 0,
  payments: [],
  paymentInstructions: null,
  paymentLinkToken: null,
}

/** Nothing confirmed yet: a preliminary price and "do not pay yet", no debt (S5-02). */
export const AwaitingConfirmation: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownRegistration({
        ...OWNED_WITHOUT_PAYMENT,
        terms: OWN_REGISTRATION.terms.map((term) => ({ ...term, status: "pending" })),
        amountDueMinor: 0,
        balanceMinor: 0,
      }),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Platby" }))
    const payment = await canvas.findByRole("region", { name: "Platba" })
    const preliminaryPrice = await canvas.findByText("Předběžná cena vybraných termínů", {
      selector: "dt",
    })
    await expect(preliminaryPrice.nextElementSibling!).toHaveTextContent(/9\s?000 Kč/)
    await expect(payment).toHaveTextContent(
      "Zatím nic neplaťte. Částka se určí po potvrzení účasti.",
    )
    await expect(payment.querySelector("a")).not.toBeInTheDocument()
  },
}

/** Only waitlisted terms: still preliminary, nothing to pay. */
export const WaitlistedOnly: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownRegistration({
        ...OWNED_WITHOUT_PAYMENT,
        terms: OWN_REGISTRATION.terms.map((term) => ({ ...term, status: "waitlisted" })),
        amountDueMinor: 0,
        balanceMinor: 0,
      }),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Platby" }))
    const payment = await canvas.findByRole("region", { name: "Platba" })
    await expect(payment).toHaveTextContent("Zatím nic neplaťte")
    await expect(payment.querySelector("a")).not.toBeInTheDocument()
  },
}

/** Confirmed 4 500 Kč, waitlisted 4 500 Kč and 2 000 Kč paid: 2 500 Kč remain; the waitlisted term is not counted. */
export const MixedPartlyPaid: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Platby" }))
    const payment = await canvas.findByRole("region", { name: "Platba" })
    // Payment details occupy their own tab, separate from the term list.
    await expect(
      within(payment).getByText("Platba", { selector: "[data-slot=card-title]" }),
    ).toBeVisible()
    await expect(payment).toHaveTextContent("Zbývá zaplatit")
    await expect(payment).toHaveTextContent("2 500 Kč")
    await expect(payment).toHaveTextContent("Zaplaceno 2 000 Kč z 4 500 Kč za potvrzené termíny.")
    await expect(payment).toHaveTextContent("Číslo účtu")
    await expect(payment).toHaveTextContent("Variabilní symbol")
    const qr = within(payment).getByRole("img", {
      name: "QR kód pro otevření webové platební stránky v telefonu",
    })
    await expect(qr).toBeVisible()
    await expect(qr.getBoundingClientRect().width).toBeLessThanOrEqual(144)
    const accountLabel = within(payment).getByText("Číslo účtu", { selector: "dt" })
    const accountBox = accountLabel.parentElement!.getBoundingClientRect()
    const qrBox = qr.getBoundingClientRect()
    const qrColumnBox = qr.parentElement!.parentElement!.getBoundingClientRect()
    const phoneTitle = within(payment).getByText("Otevřít v telefonu")
    const description = within(payment).getByText("Naskenujte kód a otevřete platební stránku.")
    const copyLink = within(payment).getByRole("button", { name: "Zkopírovat odkaz" })
    await expect(qrBox.left).toBeGreaterThan(accountBox.right)
    await expect(qrBox.top).toBeLessThan(accountBox.bottom)
    await expect(qrBox.bottom).toBeGreaterThan(accountBox.top)
    await expect(
      Math.abs(qrBox.left + qrBox.width / 2 - (qrColumnBox.left + qrColumnBox.width / 2)),
    ).toBeLessThan(2)
    const browserWindow = canvasElement.ownerDocument.defaultView!
    await expect(browserWindow.getComputedStyle(phoneTitle).textAlign).toBe("left")
    await expect(browserWindow.getComputedStyle(description).textAlign).toBe("left")
    await expect(Math.abs(copyLink.getBoundingClientRect().left - qrColumnBox.left)).toBeLessThan(2)
    await expect(canvas.queryByText("Cena celkem")).not.toBeInTheDocument()
    await expect(within(payment).getByRole("link", { name: "Otevřít platbu" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/platba\//),
    )
    await expect(canvasElement.querySelector("#platba")).not.toBeNull()
    const link = within(payment).getByRole("link", { name: "Otevřít platbu" })
    const layout = link.parentElement
    const summary = layout?.firstElementChild
    const action = link.getBoundingClientRect()
    const summaryBox = summary?.getBoundingClientRect()
    const layoutBox = layout?.getBoundingClientRect()
    const actionLayout =
      layout && summaryBox && layoutBox
        ? {
            actionLeft: action.left,
            actionWidth: action.width,
            summaryRight: summaryBox.right,
            layoutWidth: layoutBox.width,
          }
        : null
    await expect(actionLayout).not.toBeNull()
    await expect(actionLayout!.actionLeft).toBeGreaterThanOrEqual(actionLayout!.summaryRight)
    await expect(actionLayout!.actionWidth).toBeLessThan(actionLayout!.layoutWidth * 0.75)
    const root = canvasElement.ownerDocument.documentElement
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
  },
}

/** Payment and QR details are immediately visible on a phone without horizontal scrolling. */
export const MixedPartlyPaidMobile: Story = {
  globals: { ...MOBILE, theme: "light" },
  play: async (context) => {
    await userEvent.click(await context.canvas.findByRole("tab", { name: "Platby" }))
    const payment = await context.canvas.findByRole("region", { name: "Platba" })
    await expect(
      context.canvas.queryByText("Termíny", { selector: "[data-slot=card-title]" }),
    ).not.toBeVisible()
    await expect(payment).toHaveTextContent("Zbývá zaplatit")
    await expect(payment).toHaveTextContent("2 500 Kč")
    await expect(payment).toHaveTextContent("Číslo účtu")
    await expect(payment).toHaveTextContent("Variabilní symbol")
    await expect(context.canvas.getByRole("link", { name: "Otevřít platbu" })).toBeVisible()
    await expect(
      context.canvas.getByText("Přijaté platby", { selector: '[data-slot="card-title"]' }),
    ).toBeVisible()
    await expect(
      context.canvas.queryByRole("button", { name: "Přijaté platby" }),
    ).not.toBeInTheDocument()

    const qr = await context.canvas.findByRole("img", {
      name: "QR kód pro otevření webové platební stránky v telefonu",
    })
    await expect(qr).toBeVisible()
    const phoneTitle = await context.canvas.findByText("Otevřít v telefonu")
    const description = await context.canvas.findByText(
      "Naskenujte kód a otevřete platební stránku.",
    )
    const copyLink = context.canvas.getByRole("button", { name: "Zkopírovat odkaz" })
    await expect(phoneTitle).toBeVisible()
    const qrBox = qr.getBoundingClientRect()
    const qrColumnBox = qr.parentElement!.parentElement!.getBoundingClientRect()
    await expect(
      Math.abs(qrBox.left + qrBox.width / 2 - (qrColumnBox.left + qrColumnBox.width / 2)),
    ).toBeLessThan(2)
    const browserWindow = context.canvasElement.ownerDocument.defaultView!
    await expect(browserWindow.getComputedStyle(phoneTitle).textAlign).toBe("left")
    await expect(browserWindow.getComputedStyle(description).textAlign).toBe("left")
    await expect(Math.abs(copyLink.getBoundingClientRect().left - qrColumnBox.left)).toBeLessThan(2)
    await expect(
      context.canvas.queryByRole("button", { name: "Zobrazit QR kód" }),
    ).not.toBeInTheDocument()
    const root = context.canvasElement.ownerDocument.documentElement
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
  },
}

/** The red amount on the dark card (axe checks its contrast). */
export const MixedPartlyPaidDark: Story = {
  globals: { viewport: { value: "organizer1440" }, theme: "dark" },
  play: (context) => MixedPartlyPaid.play?.(context),
}

/** The narrowest desktop payment layout. */
export const MixedPartlyPaidDesktop1024: Story = {
  globals: { viewport: { value: "organizer1024" }, theme: "light" },
  play: (context) => MixedPartlyPaid.play?.(context),
}

/** Phone widths commonly used by participants. */
export const MixedPartlyPaidMobile390: Story = {
  globals: { ...MOBILE, viewport: { value: "mobile390" }, theme: "light" },
  play: (context) => MixedPartlyPaidMobile.play?.(context),
}

export const MixedPartlyPaidMobile430: Story = {
  globals: { ...MOBILE, viewport: { value: "mobile430" }, theme: "light" },
  play: (context) => MixedPartlyPaidMobile.play?.(context),
}

/** Confirmed and fully paid: "Zaplaceno", no further payment offered. */
export const MixedPaidInFull: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownRegistration({
        ...OWN_REGISTRATION,
        paidMinor: 450_000,
        balanceMinor: 0,
        paymentInstructions: null,
        paymentLinkToken: null,
        payments: [
          {
            id: "0190c0de-0000-7000-8000-000000000510",
            receivedOn: "2027-03-05",
            amountMinor: 450_000,
            source: "organizer",
          },
        ],
      }),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Platby" }))
    const payment = await canvas.findByRole("region", { name: "Platba" })
    await expect(payment).toHaveTextContent("Vše zaplaceno")
    await expect(payment.querySelector("a")).not.toBeInTheDocument()
  },
}

/** More paid than confirmed: the overpayment is named and no payment is requested. */
export const Overpaid: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownRegistration({
        ...OWN_REGISTRATION,
        paidMinor: 500_000,
        balanceMinor: -50_000,
        paymentInstructions: null,
        paymentLinkToken: null,
        payments: [
          {
            id: "0190c0de-0000-7000-8000-000000000511",
            receivedOn: "2027-03-05",
            amountMinor: 500_000,
            source: "organizer",
          },
        ],
      }),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Platby" }))
    await showsText(/O naložení s přeplatkem se domluvte s organizátorem/)
    const payment = canvas.getByRole("region", { name: "Platba" })
    await expect(payment).toHaveTextContent("Přeplatek 500 Kč")
    await expect(payment.querySelector("a")).not.toBeInTheDocument()
    await expect(payment).not.toHaveTextContent("Zbývá zaplatit")
  },
}

/** A confirmed free participation is told apart from a paid one that still waits. */
export const FreeConfirmed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownRegistration({
        ...OWNED_WITHOUT_PAYMENT,
        terms: OWN_REGISTRATION.terms.slice(0, 1).map((term) => ({ ...term, priceMinor: 0 })),
        selectedPriceMinor: 0,
        amountDueMinor: 0,
        balanceMinor: 0,
      }),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Platby" }))
    await showsText("Potvrzená účast je zdarma, nic neplatíte.")
    await expect(canvas.getByRole("region", { name: "Platba" })).toBeVisible()
    await expect(canvas.queryByText(/Předběžná cena/)).not.toBeInTheDocument()
  },
}

/** The whole registration was cancelled: marked, no further changes. */
export const RegistrationCancelled: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownRegistration({
        ...OWN_REGISTRATION,
        terms: OWN_REGISTRATION.terms.map((term) => ({ ...term, status: "cancelled" })),
        // Nothing is owed any more; what was paid stays as an overpayment (S5-02).
        selectedPriceMinor: 0,
        amountDueMinor: 0,
        balanceMinor: -200_000,
        paymentInstructions: null,
        paymentLinkToken: null,
        isCancelled: true,
        canChange: false,
      }),
    )
  },
  play: async (context) => {
    await showsText("Odhlášená přihláška")
    await userEvent.click(await context.canvas.findByRole("tab", { name: "Platby" }))
    await showsText("Účast zrušena")
    await showsText(/O naložení s přeplatkem se domluvte s organizátorem/)
    // What was paid stays visible as an overpayment even after cancellation.
    const payment = context.canvas.getByRole("region", { name: "Platba" })
    await expect(payment).toHaveTextContent("Přeplatek 2 000 Kč")
    await expect(context.canvas.queryByText(/Předběžná cena/)).not.toBeInTheDocument()
    await expect(
      context.canvas.queryByRole("button", { name: "Zrušit účast" }),
    ).not.toBeInTheDocument()
  },
}

/** "Zrušit účast" shows what leaving means before anything is sent. */
export const CancelRegistrationDialog: Story = {
  globals: { ...MOBILE, theme: "light" },
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownChange(
        makeChangePreview({ kinds: ["cancel_all"], summary: CANCEL_ALL_SUMMARY }),
      ),
    )
  },
  play: async ({ canvas }) => {
    const manageButton = await canvas.findByRole("link", { name: "Upravit přihlášku" })
    await expect(manageButton).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "Zrušit účast" })).not.toBeInTheDocument()
    await userEvent.click(await canvas.findByRole("button", { name: "Další akce" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Zrušit účast" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Odhlášení" }))
    const confirmButton = await dialog.findByRole("button", { name: "Potvrdit odhlášení" })
    await waitFor(() => expect(confirmButton).toBeVisible())
  },
}

export const CancelPreviewFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", `${CHANGES}/preview`))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Zrušit účast" }))
    await showsText("Kontrolu změn se nepodařilo načíst. Zkuste to prosím znovu.")
  },
}

export const ChangesLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", CHANGES))
  },
  play: () => showsText(/Změny přihlášky se nepodařilo načíst/),
}

export const ProgrammeLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", PROGRAMME))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Program" }))
    await showsText("Program se nepodařilo načíst")
  },
}

export const ProgrammeNotReady: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...programmeHandlers.participantEmpty())
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Program" }))
    await showsText("Program zatím není připravený.")
  },
}

/** Another participant's or a removed registration: nothing private, a way back. */
export const Unavailable: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", DETAIL, 404))
  },
  play: () => showsText("Záznam není dostupný"),
}

export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", DETAIL))
  },
  play: () => showsText("Data se nepodařilo načíst"),
}

export const RefreshFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failsOnRefresh("get", DETAIL, {
        ...OWN_REGISTRATION,
        availableTerms: AVAILABLE_TERMS,
        ...NO_QUESTIONS,
      }),
    )
  },
  play: async (context) => {
    await showsHeading(EVENT)(context)
    await refresh(context.canvas)
    await showsText(/Zobrazené údaje jsou z posledního úspěšného načtení/)
  },
}

export const SessionEnded: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", DETAIL, 401))
  },
  play: () => showsText("Přihlášení vypršelo. Pro zobrazení přihlášek si vyžádejte nový odkaz."),
}

/** The payment callout opens its own tab; the stay remains focused on dates and rooms. */
export const SeparateStayAndPayments: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByRole("tab", { name: "Pobyt" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    const terms = await canvas.findByText("Termíny", { selector: '[data-slot="card-title"]' })
    await expect(terms).toBeVisible()
    await expect(canvas.queryByRole("region", { name: "Platba" })).not.toBeInTheDocument()
    const callout = within(canvas.getByRole("region", { name: "Stav platby" }))
    await expect(callout.getByText("Zbývá zaplatit")).toBeVisible()
    const remaining = callout.getByText("2 500 Kč")
    await expect(remaining).toHaveClass("text-destructive")
    await expect(callout.queryByText("K doplacení")).not.toBeInTheDocument()
    const paymentLink = callout.getByRole("link", { name: "Platební údaje" })
    const layout = paymentLink.parentElement!
    const summary = layout.firstElementChild!
    const summaryBox = summary.getBoundingClientRect()
    const actionBox = paymentLink.getBoundingClientRect()
    const viewportWidth = canvasElement.ownerDocument.defaultView!.innerWidth
    if (viewportWidth < 640) {
      await expect(actionBox.top).toBeGreaterThanOrEqual(summaryBox.bottom)
    } else {
      await expect(actionBox.left).toBeGreaterThanOrEqual(summaryBox.right)
    }
    await userEvent.click(paymentLink)
    await expect(await canvas.findByRole("tab", { name: "Platby" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(await canvas.findByRole("region", { name: "Platba" })).toBeVisible()
    await expect(terms).not.toBeVisible()
    await expect(canvas.getByText("Číslo účtu", { selector: "dt" })).toBeVisible()
    await userEvent.click(canvas.getByRole("tab", { name: "Pobyt" }))
    await expect(terms).toBeVisible()
    await expect(canvas.queryByRole("region", { name: "Platba" })).not.toBeInTheDocument()
    const page = canvasElement.ownerDocument.documentElement
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
  },
}

export const SeparateStayAndPaymentsMobile: Story = {
  globals: { ...MOBILE, theme: "light" },
  play: SeparateStayAndPayments.play,
}

/** An existing received-payments anchor opens the payment tab and scrolls to the always-visible history. */
export const PaymentAnchor: Story = {
  args: { url: `/my-registrations/${OWN_REGISTRATION.id}?tab=stay#prijate-platby` },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Platby" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(
      await canvas.findByText("Přijaté platby", { selector: '[data-slot="card-title"]' }),
    ).toBeVisible()
    await expect(canvas.getByRole("region", { name: "Platba" })).toBeVisible()
  },
}

/** Long transfer values and a high remaining amount stay readable on a narrow phone. */
export const LongPaymentDetailsMobile: Story = {
  args: { url: `/my-registrations/${OWN_REGISTRATION.id}?tab=payments` },
  globals: { ...MOBILE, theme: "light" },
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.ownRegistration({
        ...OWN_REGISTRATION,
        selectedPriceMinor: 9_999_999_900,
        amountDueMinor: 9_999_999_900,
        balanceMinor: 9_999_999_900,
        paidMinor: 0,
        paymentInstructions: {
          ...OWN_REGISTRATION.paymentInstructions!,
          variableSymbol: "2610190042234567890123456789012345",
          account: {
            prefix: "123456",
            number: "20001453991234567890",
            bankCode: "0800",
          },
        },
      }),
    )
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByText("Otevřít v telefonu")).toBeVisible()
    await expect(canvas.getByText("123456-20001453991234567890/0800")).toBeVisible()
    await expect(canvas.getByText("2610190042234567890123456789012345")).toBeVisible()
    const root = canvasElement.ownerDocument.documentElement
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
  },
}
