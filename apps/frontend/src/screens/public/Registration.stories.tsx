import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"

import { failOn, neverAnswer } from "@/screens/msw"
import { screenMeta, showsHeading } from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { participantHandlers } from "@/features/participant-access/fixtures/handlers"
import { EMPTY_PROFILE, PROFILE } from "@/features/participant-access/fixtures/participant"
import { publicEventHandlers } from "@/features/public-events/fixtures/handlers"
import {
  PUBLIC_EVENT,
  PUBLIC_EVENT_WITHOUT_CONDITIONS,
  PUBLIC_ID,
} from "@/features/public-events/fixtures/publicEvent"
import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import {
  CONFIRMED_RESULT,
  makeRegistrationResult,
} from "@/features/registrations/fixtures/publicRegistration"
import { SCHOOL, TROOP } from "@/features/registrations/fixtures/questions"

const EVENT = `/public/events/:publicId`
const SUBMIT = `/public/events/:publicId/registrations`

const meta = {
  title: "Screens/Public/Registration",
  ...screenMeta,
  args: { url: `/e/${PUBLIC_ID}/registration` },
  beforeEach: ({ msw }) => {
    msw.use(
      ...participantHandlers.signedOut(),
      ...publicEventHandlers.detail(),
      ...registrationHandlers.submitted(),
    )
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>
type Canvas = StoryContext["canvas"]

const CONFIRMATION = { name: /Potvrzuji, že jsem si přečetl\/a podmínky účasti/ }
const CONDITIONS_REQUIRED = "Potvrďte, že jste si přečetli podmínky účasti."
const SAVED = { name: "Přihláška je uložená" }

// The form runs in four steps (S5-T03); a step is open once its heading shows.
const STEP = {
  terms: "Termíny",
  contact: "Účastník a kontakt",
  extras: "Doplňující údaje",
  summary: "Souhrn a odeslání",
}
const stepOpens = (canvas: Canvas, title: string) =>
  canvas.findByRole("heading", { level: 2, name: title }, { timeout: 5000 })
const next = (canvas: Canvas) => userEvent.click(canvas.getByRole("button", { name: "Pokračovat" }))
const send = (canvas: Canvas) =>
  userEvent.click(canvas.getByRole("button", { name: "Odeslat přihlášku" }))

/** Turnus 1, then on to the contact step. */
async function toContact(canvas: Canvas) {
  await userEvent.click(
    await canvas.findByRole("checkbox", { name: /Turnus 1/ }, { timeout: 5000 }),
  )
  await next(canvas)
  await stepOpens(canvas, STEP.contact)
}

async function fillContact(canvas: Canvas) {
  await userEvent.type(canvas.getByLabelText(/^Jméno/), "Tereza")
  await userEvent.type(canvas.getByLabelText(/^Příjmení/), "Nováková")
  await userEvent.type(canvas.getByLabelText(/^E-mail/), "tereza.novakova@example.cz")
  await userEvent.type(canvas.getByLabelText(/^Telefon/), "+420 777 123 456")
}

/** The transport of „Doplňující údaje“, required each way (S5-03). */
async function chooseTransport(canvas: Canvas) {
  for (const direction of ["Doprava tam", "Doprava zpět"]) {
    await userEvent.click(
      within(canvas.getByRole("radiogroup", { name: direction })).getByRole("radio", {
        name: "Společná doprava",
      }),
    )
  }
}

/** Turnus 1, the contact and the transport, then on to the summary, as a visitor would. */
async function toSummary({ canvas }: Pick<StoryContext, "canvas">) {
  await toContact(canvas)
  await fillContact(canvas)
  await next(canvas)
  await stepOpens(canvas, STEP.extras)
  await chooseTransport(canvas)
  await next(canvas)
  await stepOpens(canvas, STEP.summary)
}

/** All four desktop rail items share a height and center their icon/label pair. */
async function expectCenteredSteps(canvas: Canvas, current: number) {
  const rail = within(canvas.getByRole("navigation", { name: "Kroky přihlášky" }))
  const items = rail.getAllByRole("listitem")
  await expect(items).toHaveLength(4)
  await expect(items[current]).toHaveAttribute("aria-current", "step")

  const measurements = items.map((item) => {
    const itemRect = item.getBoundingClientRect()
    const content =
      item.querySelector<HTMLElement>(":scope > button") ??
      item.querySelector<HTMLElement>(":scope > span")
    if (!content) throw new Error("Step rail item has no content")
    const indicator = content.querySelector<HTMLElement>(":scope > span[aria-hidden]")
    const label = content.querySelector<HTMLElement>(":scope > span.whitespace-nowrap")
    if (!indicator || !label) throw new Error("Step rail item is missing its indicator or label")
    const indicatorRect = indicator.getBoundingClientRect()
    const labelRect = label.getBoundingClientRect()
    const centerX = (itemRect.left + itemRect.right) / 2
    const centerY = (itemRect.top + itemRect.bottom) / 2
    return {
      height: item.clientHeight,
      contentHeight: content.getBoundingClientRect().height,
      radius: parseFloat(getComputedStyle(content).borderTopLeftRadius),
      horizontalOffset: Math.abs((indicatorRect.left + labelRect.right) / 2 - centerX),
      verticalOffset: Math.max(
        Math.abs((indicatorRect.top + indicatorRect.bottom) / 2 - centerY),
        Math.abs((labelRect.top + labelRect.bottom) / 2 - centerY),
      ),
    }
  })

  for (const { radius, height, contentHeight } of measurements) {
    await expect(contentHeight).toBe(height)
    await expect(radius).toBeGreaterThanOrEqual(height / 2)
  }

  await expect(
    Math.max(...measurements.map(({ height }) => height)) -
      Math.min(...measurements.map(({ height }) => height)),
  ).toBe(0)
  await expect(
    Math.max(...measurements.map(({ horizontalOffset }) => horizontalOffset)),
  ).toBeLessThan(2)
  await expect(Math.max(...measurements.map(({ verticalOffset }) => verticalOffset))).toBeLessThan(
    1,
  )
}

/** Fills the form for Turnus 1 the way a visitor would, then sends it. */
async function register(context: Pick<StoryContext, "canvas">, isConfirming = true) {
  await toSummary(context)
  if (isConfirming) await userEvent.click(context.canvas.getByRole("checkbox", CONFIRMATION))
  await send(context.canvas)
}

/** Registration form of an event with open registration, linking to its detail (S2-06, S2-07, F55). */
export const Form: Story = {
  play: async (context) => {
    await showsHeading(PUBLIC_EVENT.name)(context)
    const header = within(context.canvasElement.querySelector("header")!)
    await expect(
      header.getByRole("link", { name: "Katalog akcí", current: "page" }),
    ).toHaveAttribute("data-variant", "navigation")
    const { canvas } = context
    const back = within(context.canvasElement).getByRole("link", { name: "Zpět na detail akce" })
    await expect(back).toHaveAttribute("href", `/e/${PUBLIC_ID}`)
    await stepOpens(canvas, STEP.terms)
    const steps = within(canvas.getByRole("navigation", { name: "Kroky přihlášky" }))
    await expect(steps.getAllByRole("listitem")).toHaveLength(4)
    await expect(canvas.getByRole("checkbox", { name: /Turnus 1/ })).toBeVisible()
    await expect(canvas.queryByRole("radio", { name: "Žena" })).not.toBeInTheDocument()
  },
}

/** A direct invitation to an unpublished event does not select the public catalog. */
export const UnpublishedEventNavigation: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.detail({ ...PUBLIC_EVENT, isPublished: false }))
  },
  play: async (context) => {
    await showsHeading(PUBLIC_EVENT.name)(context)
    const header = within(context.canvasElement.querySelector("header")!)
    await expect(header.getByRole("link", { name: "Katalog akcí" })).not.toHaveAttribute(
      "aria-current",
    )
    await expect(
      context.canvas.queryByRole("link", { name: "Zpět na detail akce" }),
    ).not.toBeInTheDocument()
  },
}

/** Back to a done step and on again: every value stays (S5-T03). */
export const StepsKeepValues: Story = {
  play: async ({ canvas }) => {
    await stepOpens(canvas, STEP.terms)
    await expectCenteredSteps(canvas, 0)
    await toContact(canvas)
    await expectCenteredSteps(canvas, 1)
    await fillContact(canvas)
    await next(canvas)
    await stepOpens(canvas, STEP.extras)
    await expectCenteredSteps(canvas, 2)
    await expect(canvas.queryByRole("region", { name: "Otázky k účasti" })).not.toBeInTheDocument()
    await expect(canvas.getByRole("group", { name: "Doprava" })).toBeVisible()
    await expect(canvas.getByRole("group", { name: "Strava" })).toBeVisible()
    await expect(canvas.getByRole("group", { name: "Zdravotní omezení" })).toBeVisible()
    await expect(
      canvas.queryByText("Navazující termíny jsou jeden pobyt, mezi nimi se necestuje."),
    ).not.toBeInTheDocument()
    await userEvent.type(canvas.getByLabelText("Poznámka k dopravě tam"), "Nastoupím v Brně")
    await userEvent.type(canvas.getByLabelText("Poznámka k dopravě zpět"), "Vyzvedne mě rodič")
    await userEvent.type(canvas.getByLabelText("Poznámka ke stravě"), "Bez ořechů")
    const steps = within(canvas.getByRole("navigation", { name: "Kroky přihlášky" }))
    const items = steps.getAllByRole("listitem")
    await expect(items).toHaveLength(4)
    await expect(items[2]).toHaveAttribute("aria-current", "step")
    await expect(items[3]!.querySelector("button")).toBeNull()
    const heights = items.map((item) => item.clientHeight)
    await expect(new Set(heights).size).toBe(1)
    const completed = steps.getByRole("button", { name: /Účastník a kontakt/ })
    await userEvent.hover(completed)
    await userEvent.tab()
    completed.focus()
    await expect(completed).toHaveFocus()
    await userEvent.click(canvas.getByRole("button", { name: "Změnit účastník a kontakt" }))
    await stepOpens(canvas, STEP.contact)
    await expect(canvas.getByLabelText(/^Jméno/)).toHaveValue("Tereza")
    await userEvent.click(canvas.getByRole("button", { name: "Zpět" }))
    await stepOpens(canvas, STEP.terms)
    await expect(canvas.getByRole("checkbox", { name: /Turnus 1/ })).toBeChecked()
    await next(canvas)
    await stepOpens(canvas, STEP.contact)
    await next(canvas)
    await stepOpens(canvas, STEP.extras)
    await expect(canvas.getByLabelText("Poznámka k dopravě tam")).toHaveValue("Nastoupím v Brně")
    await expect(canvas.getByLabelText("Poznámka k dopravě zpět")).toHaveValue("Vyzvedne mě rodič")
    await expect(canvas.getByLabelText("Poznámka ke stravě")).toHaveValue("Bez ořechů")
    await chooseTransport(canvas)
    await next(canvas)
    await stepOpens(canvas, STEP.summary)
    await expectCenteredSteps(canvas, 3)
  },
}

/** Adjacent selected term ranges describe one stay; separate choices do not (S5-T08). */
export const AdjacentSelectedTerms: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.detail({
        ...PUBLIC_EVENT_WITHOUT_CONDITIONS,
        terms: [
          { ...PUBLIC_EVENT.terms[0]!, endDate: "2027-07-17" },
          { ...PUBLIC_EVENT.terms[1]!, startDate: "2027-07-18" },
        ],
      }),
    )
  },
  play: async ({ canvas }) => {
    await stepOpens(canvas, STEP.terms)
    await userEvent.click(
      await canvas.findByRole("checkbox", { name: /Turnus 1/ }, { timeout: 5000 }),
    )
    await userEvent.click(
      await canvas.findByRole("checkbox", { name: /Turnus 2/ }, { timeout: 5000 }),
    )
    await next(canvas)
    await stepOpens(canvas, STEP.contact)
    await fillContact(canvas)
    await next(canvas)
    await stepOpens(canvas, STEP.extras)
    await expect(
      canvas.getByText("Navazující termíny jsou jeden pobyt, mezi nimi se necestuje."),
    ).toBeVisible()
  },
}

/** Dark mode keeps the needs groups and both transport notes readable. */
export const NeedsDark: Story = {
  globals: { theme: "dark" },
  play: async ({ canvas }) => {
    await toContact(canvas)
    await fillContact(canvas)
    await next(canvas)
    await stepOpens(canvas, STEP.extras)
    await expect(canvas.getByRole("group", { name: "Doprava" })).toBeVisible()
    await expect(canvas.getByLabelText("Poznámka k dopravě tam")).toBeVisible()
    await expect(canvas.getByLabelText("Poznámka k dopravě zpět")).toBeVisible()
    await expect(canvas.getByRole("group", { name: "Strava" })).toBeVisible()
    await expect(canvas.getByRole("group", { name: "Zdravotní omezení" })).toBeVisible()
  },
}

/** Phone at 360 px: only the current step is named, with its progress; nothing scrolls sideways. */
export const Mobile: Story = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await toContact(canvas)
    await showsText("Krok 2 ze 4")
    await expect(canvas.getByRole("button", { name: "Pokračovat" })).toBeVisible()
    const page = canvasElement.ownerDocument.documentElement
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
  },
}

/** The last step recaps every value, each part with „Změnit“; health stays folded (S5-T08). */
export const Summary: Story = {
  play: async ({ canvas }) => {
    await toContact(canvas)
    await fillContact(canvas)
    await next(canvas)
    await stepOpens(canvas, STEP.extras)
    await chooseTransport(canvas)
    await userEvent.type(canvas.getByLabelText("Zdravotní omezení"), "Alergie na pyl")
    await next(canvas)
    await stepOpens(canvas, STEP.summary)
    for (const part of [STEP.terms, STEP.contact, STEP.extras]) {
      await expect(
        canvas.getByRole("button", { name: `Změnit ${part.toLowerCase()}` }),
      ).toBeVisible()
    }
    await showsText("tereza.novakova@example.cz")
    await showsText("+420 777 123 456")
    await expect(canvas.queryByText("Alergie na pyl")).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Zobrazit zdravotní omezení" }))
    await showsText("Alergie na pyl")
    await expect(canvas.getByRole("checkbox", CONFIRMATION)).toBeVisible()
  },
}

/** The summary at 360 px: long values wrap inside the page. */
export const SummaryMobile: Story = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  play: async (context) => {
    await toSummary(context)
    await showsText("tereza.novakova@example.cz")
    const trigger = context.canvas.getByRole("button", { name: "podmínky účasti" })
    const marker = trigger.parentElement!.querySelector<HTMLElement>('[aria-hidden="true"]')!
    const linkBounds = trigger.getBoundingClientRect()
    const markerBounds = marker.getBoundingClientRect()
    await expect(markerBounds.left).toBeGreaterThan(linkBounds.right)
    await expect(markerBounds.top).toBeLessThan(linkBounds.bottom)
    await expect(markerBounds.bottom).toBeGreaterThan(linkBounds.top)
    const checkbox = context.canvas.getByRole("checkbox", CONFIRMATION)
    const label = context.canvasElement.querySelector(`label[for="${checkbox.id}"]`)!
    const firstLine = context.canvasElement.ownerDocument.createRange()
    firstLine.setStart(label.firstElementChild!.firstChild!, 0)
    firstLine.setEnd(label.firstElementChild!.firstChild!, 1)
    const firstLineBounds = firstLine.getBoundingClientRect()
    const checkboxBounds = checkbox.getBoundingClientRect()
    await expect(checkboxBounds.top).toBeLessThan(firstLineBounds.bottom)
    await expect(checkboxBounds.bottom).toBeGreaterThan(firstLineBounds.top)
    const page = context.canvasElement.ownerDocument.documentElement
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
  },
}

/** A signed-in participant's profile prefills the contact details, which stay editable (S4-08). */
export const PrefilledFromProfile: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...participantHandlers.profile())
  },
  play: async ({ canvas }) => {
    await toContact(canvas)
    const firstName = canvas.getByLabelText(/^Jméno/)
    await expect(firstName).toHaveValue(PROFILE.firstName)
    await expect(canvas.getByLabelText(/^Příjmení/)).toHaveValue(PROFILE.lastName)
    await expect(canvas.getByLabelText(/^E-mail/)).toHaveValue(PROFILE.email)
    await expect(canvas.getByLabelText(/^Telefon/)).toHaveValue("604 123 456")
    await userEvent.clear(firstName)
    await userEvent.type(firstName, "Tereza")
    await expect(firstName).toHaveValue("Tereza")
  },
}

/** An incomplete profile prefills only what it holds and the sign-in e-mail (S4-08). */
export const PrefilledFromEmptyProfile: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...participantHandlers.profile(EMPTY_PROFILE))
  },
  play: async ({ canvas }) => {
    await toContact(canvas)
    await expect(canvas.getByLabelText(/^E-mail/)).toHaveValue(EMPTY_PROFILE.email)
    await expect(canvas.getByLabelText(/^Jméno/)).toHaveValue("")
    await expect(canvas.getByLabelText(/^Telefon/)).toHaveValue("")
  },
}

/** The terms start collapsed beside an unchecked confirmation, on the last step (F07). */
export const ConditionsCollapsed: Story = {
  play: async (context) => {
    await toSummary(context)
    const { canvas } = context
    await expect(canvas.getByRole("button", { name: "podmínky účasti" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
    await expect(canvas.getByRole("checkbox", CONFIRMATION)).not.toBeChecked()
    await expect(canvas.queryByText(/Záloha 2 000 Kč/)).not.toBeInTheDocument()
  },
}

/** Opening the terms shows the current text in the form and does not tick the confirmation (F07). */
export const ConditionsExpanded: Story = {
  play: async (context) => {
    await toSummary(context)
    const { canvas } = context
    await userEvent.click(canvas.getByRole("button", { name: "podmínky účasti" }))
    const conditions = within(canvas.getByRole("region", { name: "Podmínky účasti" }))
    await expect(conditions.getAllByRole("listitem")).toHaveLength(4)
    await expect(conditions.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Věk účastníka 11 až 15 let.",
      "Zdravotní způsobilost potvrzená rodičem při přihlášce.",
      "Záloha 2 000 Kč je splatná do 7 dnů od přihlášení.",
      "Při odhlášení do 30 dnů před začátkem turnusu vracíme celou zálohu, později 50 %.",
    ])
    await expect(canvas.getByRole("checkbox", CONFIRMATION)).not.toBeChecked()
    await userEvent.click(canvas.getByRole("button", { name: "podmínky účasti" }))
    await expect(canvas.getByRole("checkbox", CONFIRMATION)).not.toBeChecked()
    await userEvent.click(canvas.getByText("Potvrzuji, že jsem si přečetl/a", { exact: false }))
    await expect(canvas.getByRole("checkbox", CONFIRMATION)).toBeChecked()
  },
}

/** The confirmation ticked on its own, without opening the terms (F07). */
export const ConditionsConfirmed: Story = {
  play: async (context) => {
    await toSummary(context)
    const { canvas } = context
    const confirmation = canvas.getByRole("checkbox", CONFIRMATION)
    await userEvent.click(confirmation)
    await expect(confirmation).toBeChecked()
    await expect(canvas.getByRole("button", { name: "podmínky účasti" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
  },
}

/** Without terms there is no checkbox and no link, and the form is sent without confirming (F07). */
export const NoConditions: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.detail(PUBLIC_EVENT_WITHOUT_CONDITIONS))
  },
  play: async (context) => {
    const { canvas } = context
    await toSummary(context)
    await expect(canvas.queryByRole("checkbox", CONFIRMATION)).not.toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: "podmínky účasti" })).toBeNull()
    await send(canvas)
    await expect(await canvas.findByRole("heading", SAVED)).toBeVisible()
  },
}

/** Sent without the confirmation: nothing is sent and the form says what is needed (F07). */
export const ConditionsNotConfirmed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("post", SUBMIT))
  },
  play: async (context) => {
    await register(context, false)
    await showsText(CONDITIONS_REQUIRED)
    await expect(context.canvas.getByRole("button", { name: "Odeslat přihlášku" })).toBeEnabled()
  },
}

/** The server refuses a submission without the confirmation: explained at the checkbox (F07). */
export const ConditionsRefusedByServer: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", SUBMIT, 400, {
        code: "conditions_unconfirmed",
        message: CONDITIONS_REQUIRED,
      }),
    )
  },
  play: async (context) => {
    await register(context)
    await showsText(CONDITIONS_REQUIRED)
  },
}

/** "Jiná odpověď" opens a field for the participant's own words (F64). */
export const OwnGenderAnswer: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.detail({ ...PUBLIC_EVENT_WITHOUT_CONDITIONS, isGenderRequired: true }),
    )
  },
  play: async (context) => {
    await showsHeading(PUBLIC_EVENT.name)(context)
    const { canvas } = context
    await toContact(canvas)
    const words = { name: "Vlastní odpověď (nepovinné)" }
    await expect(canvas.queryByRole("textbox", words)).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole("radio", { name: "Jiná odpověď" }))
    await userEvent.type(canvas.getByRole("textbox", words), "nebinární")
    await expect(canvas.getByRole("textbox", words)).toHaveValue("nebinární")
  },
}

/** Each step explains its own required fields before the next one opens; nothing is sent. */
export const ValidationErrors: Story = {
  play: async ({ canvas }) => {
    await stepOpens(canvas, STEP.terms)
    await next(canvas)
    await showsText("Vyberte alespoň jeden termín.")
    await toContact(canvas)
    await next(canvas)
    await showsText("Vyplňte jméno.")
    await showsText("Vyplňte telefon.")
    await expect(canvas.getByRole("heading", { level: 2, name: STEP.contact })).toBeVisible()
    await fillContact(canvas)
    await next(canvas)
    await stepOpens(canvas, STEP.extras)
    await next(canvas)
    await showsText("Vyberte vlastní, nebo společnou dopravu tam.")
    await showsText("Vyberte vlastní, nebo společnou dopravu zpět.")
    await expect(canvas.getByRole("heading", { level: 2, name: STEP.extras })).toBeVisible()
  },
}

export const Submitting: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("post", SUBMIT))
  },
  play: async (context) => {
    await register(context)
    await expect(
      await context.canvas.findByRole("button", { name: "Odesílám přihlášku…" }),
    ).toBeDisabled()
  },
}

/** Saved: both terms wait for the organizer, nothing to pay yet (S2-08). */
export const SubmittedPending: Story = {
  play: async (context) => {
    await register(context)
    await expect(await context.canvas.findByRole("heading", SAVED)).toBeVisible()
  },
}

/** Saved with a confirmed term: the amount due, payment details and the QR link. */
export const SubmittedWithPayment: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.submitted(CONFIRMED_RESULT))
  },
  play: async (context) => {
    await register(context)
    await expect(
      await context.canvas.findByRole("img", { name: "QR kód s odkazem na platbu" }),
    ).toBeVisible()
  },
}

/** Saved, but every chosen term is full: the visitor is a substitute. */
export const SubmittedWaitlisted: Story = {
  beforeEach: ({ msw }) => {
    const result = makeRegistrationResult()
    msw.use(
      ...registrationHandlers.submitted({
        ...result,
        terms: result.terms.map((term) => ({ ...term, status: "waitlisted" })),
      }),
    )
  },
  play: async (context) => {
    await register(context)
    await expect(await context.canvas.findByRole("heading", SAVED)).toBeVisible()
    await showsText("Pokud se místo uvolní a bude vám přiděleno, dáme vám vědět e-mailem.")
  },
}

/** The e-mail already has a registration for the event: nothing new is saved. */
export const AlreadyRegistered: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", SUBMIT, 409, { code: "already_registered" }))
  },
  play: async (context) => {
    await register(context)
    await showsText("Přihláška s tímto e-mailem již existuje")
  },
}

/** Registration closed while the form was open. */
export const RegistrationUnavailable: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", SUBMIT, 404))
  },
  play: async (context) => {
    await register(context)
    await showsText("Přihlašování není dostupné")
  },
}

/** A chosen term no longer exists: the form returns to the terms and explains it there. */
export const UnknownTerm: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", SUBMIT, 400, {
        code: "term_unknown",
        message: "Vybraný termín už není v nabídce. Vyberte termíny znovu.",
      }),
    )
  },
  play: async (context) => {
    await register(context)
    await showsText("Vybraný termín už není v nabídce. Vyberte termíny znovu.")
    await stepOpens(context.canvas, STEP.terms)
  },
}

export const SubmitFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", SUBMIT))
  },
  play: async (context) => {
    await register(context)
    await showsText(
      "Přihlášku se nepodařilo odeslat. Vyplněné údaje zůstaly zachované, zkuste to prosím znovu.",
    )
  },
}

/** Too many registrations from the visitor's network or for the event (#559): the values stay. */
export const TooManyRequests: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", SUBMIT, 429, {
        code: "too_many_requests",
        message: "Příliš mnoho požadavků. Zkuste to prosím později.",
      }),
    )
  },
  play: async (context) => {
    await register(context)
    await showsText("Příliš mnoho požadavků. Zkuste to prosím později.")
  },
}

/** The event has no term yet: nothing to register for. */
export const NoTerms: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.detail({ ...PUBLIC_EVENT, terms: [] }))
  },
  play: () => showsText("Akce nemá termíny k výběru"),
}

/** A draft, missing or malformed link: the same unavailable page. */
export const EventUnavailable: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", EVENT, 404))
  },
  play: () => showsText("Akce není dostupná"),
}

export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", EVENT))
  },
  play: () => showsText("Akci se nepodařilo načíst"),
}

// ─── The organizer's questions (#485) ──────────────────────────────────────

const WITH_QUESTIONS = {
  ...PUBLIC_EVENT_WITHOUT_CONDITIONS,
  questions: [SCHOOL, TROOP],
}

/** On to the step of the organizer's questions. */
async function toExtras(canvas: Canvas) {
  await toContact(canvas)
  await fillContact(canvas)
  await next(canvas)
  await stepOpens(canvas, STEP.extras)
  await chooseTransport(canvas)
  return within(canvas.getByRole("region", { name: "Otázky k účasti" }))
}

/** A required question needs an answer; an optional one can stay "Neuvádím". */
export const Questions: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.detail(WITH_QUESTIONS))
  },
  play: async ({ canvas }) => {
    const section = await toExtras(canvas)
    const radios = section.getAllByRole("radio")
    await expect(radios[0]).toHaveAccessibleName("ZŠ Lipová")
    await expect(radios[1]).toHaveAccessibleName("ZŠ Dubová")
    await expect(section.queryByText("Pohlaví pro ubytování")).not.toBeInTheDocument()
    await expect(section.getAllByRole("radiogroup")).toHaveLength(2)
    await expect(section.getByRole("radio", { name: "Neuvádím" })).toBeChecked()
    await next(canvas)
    await showsText("Vyberte odpověď.")
    await userEvent.click(section.getByRole("radio", { name: "ZŠ Dubová" }))
    await next(canvas)
    await stepOpens(canvas, STEP.summary)
    await send(canvas)
    await expect(await canvas.findByRole("heading", SAVED)).toBeVisible()
  },
}

/** Every organizer question is optional. */
export const OptionalQuestions: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.detail({
        ...PUBLIC_EVENT_WITHOUT_CONDITIONS,
        questions: [TROOP],
      }),
    )
  },
  play: async ({ canvas }) => {
    const section = await toExtras(canvas)
    await expect(section.getByRole("radiogroup")).not.toHaveAttribute("aria-required", "true")
    await expect(section.getByRole("radio", { name: "Neuvádím" })).toBeVisible()
  },
}

/** The organizer changed the questions after the form opened: asked again, values kept. */
export const QuestionsChanged: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.detail(WITH_QUESTIONS),
      ...failOn("post", SUBMIT, 409, {
        code: "questions_changed",
        message: "Otázky přihlášky se mezitím změnily. Zkontrolujte odpovědi a odešlete je znovu.",
      }),
    )
  },
  play: async ({ canvas }) => {
    const section = await toExtras(canvas)
    await userEvent.click(section.getByRole("radio", { name: "ZŠ Lipová" }))
    await next(canvas)
    await stepOpens(canvas, STEP.summary)
    await send(canvas)
    // The refusal is explained where the answers are, with the other steps kept.
    await stepOpens(canvas, STEP.extras)
    await showsText(
      "Otázky přihlášky se mezitím změnily. Zkontrolujte odpovědi a odešlete je znovu.",
    )
    await showsText("Tereza Nováková, tereza.novakova@example.cz")
  },
}

/** Rooms are split by gender (PO feedback on #485): an answer is needed, "Nechci uvést" counts. */
export const GenderRequired: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.detail({ ...PUBLIC_EVENT_WITHOUT_CONDITIONS, isGenderRequired: true }),
    )
  },
  play: async ({ canvas }) => {
    await toContact(canvas)
    await expect(canvas.queryByText("Pro rozdělení do pokojů.")).not.toBeInTheDocument()
    await expect(canvas.getByRole("radiogroup")).toHaveAttribute("aria-required", "true")
    await fillContact(canvas)
    await next(canvas)
    await showsText("Vyberte odpověď, i kdyby to mělo být „Nechci uvést“.")
    await userEvent.click(canvas.getByRole("radio", { name: "Nechci uvést" }))
    await next(canvas)
    await stepOpens(canvas, STEP.extras)
    await chooseTransport(canvas)
    await next(canvas)
    await stepOpens(canvas, STEP.summary)
    await send(canvas)
    await expect(await canvas.findByRole("heading", SAVED)).toBeVisible()
  },
}
