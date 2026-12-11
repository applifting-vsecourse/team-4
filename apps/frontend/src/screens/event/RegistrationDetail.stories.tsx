import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { apiUrl, failOn, failsOnRefresh } from "@/screens/msw"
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
import { openDialog, refresh, showsText } from "@/screens/steps"

import { organizerRoommateWishesSchema } from "@/features/registrations/api/roommateWishSchemas"
import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import { SCHOOL, TROOP } from "@/features/registrations/fixtures/questions"
import { makeOwnChange } from "@/features/registrations/fixtures/registrationChanges"
import {
  makeRegistrationDetail,
  TERM_AUGUST,
  TERM_JULY,
} from "@/features/registrations/fixtures/registrations"
import { ORGANIZER_WISHES, STORED_WISHES } from "@/features/registrations/fixtures/roommateWishes"

const REGISTRATION_ID = makeRegistrationDetail().id
const DETAIL = "/organizations/:organizationId/events/:eventId/registrations/:registrationId"
const NAME = "Anna Nováková"
const TERM_ID = TERM_JULY.termId
const TERM_LABEL = TERM_JULY.label
const PENDING = makeOwnChange({ registrationId: REGISTRATION_ID })

const DETAIL_URL = eventUrl(`/registrations/${REGISTRATION_ID}`)

const meta = {
  title: "Screens/Event/RegistrationDetail",
  ...screenMeta,
  args: { url: DETAIL_URL },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

/** One registration with its payments (S2-11, S2-12). */
export const RegistrationDetail: Story = { play: showsHeading(NAME) }

/** PO feedback point 11: align the overview, group payment history, and give long sections full width. */
export const PoFeedbackLayoutPreview: Story = { play: showsHeading(NAME) }

/** One action changes the registration for the participant (F10-1); no inline corrections. */
export const EditAction: Story = {
  play: async (context) => {
    await showsHeading(NAME)(context)
    const edit = context.canvas.getByRole("link", { name: "Upravit přihlášku" })
    await expect(edit).toHaveAttribute("href", expect.stringMatching(/\/edit\?tab=stay$/))
    await userEvent.click(context.canvas.getByRole("tab", { name: "Údaje přihlášky" }))
    const needs = await context.canvas.findByText("Doprava, strava a zdraví")
    await expect(
      within(needs.closest<HTMLElement>('[data-slot="card"]')!).queryByRole("button"),
    ).not.toBeInTheDocument()
  },
}

/** Historie změn names who changed the registration and keeps the old and new values (F10-1). */
export const ChangeHistoryAuthors: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.registrationChanges([
        makeOwnChange({
          id: "0190c0de-0000-7000-8000-000000000711",
          registrationId: REGISTRATION_ID,
          status: "applied",
          decidedAt: "2027-03-12T09:00:00.000Z",
          author: { role: "organizer", name: "Petr Svoboda" },
        }),
        makeOwnChange({
          registrationId: REGISTRATION_ID,
          status: "approved",
          decidedAt: "2027-03-11T09:00:00.000Z",
        }),
      ]),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
    await expect(await canvas.findByText(/Organizátor Petr Svoboda/)).toBeVisible()
    await expect(canvas.getByText(/Účastník ·/)).toBeVisible()
    const [first] = canvas.getAllByRole("button", { name: "Původní a nové hodnoty" })
    await userEvent.click(first!)
    const [table] = await canvas.findAllByRole("table")
    await expect(table).toBeVisible()
  },
}

/** The participant's roommate wishes, read-only for the organizer (S4-05). */
export const RoommateWishes: Story = {
  play: async (context) => {
    await showsHeading(NAME)(context)
    await expect(await context.canvas.findByText("Přání na spolubydlící")).toBeVisible()
    await expect(context.canvas.getByText("Barbora Kučerová, Kristýna Dvořáková")).toBeVisible()
  },
}

const ORGANIZER_WISHES_URL =
  "/organizations/:organizationId/events/:eventId/registrations/:registrationId/roommate-wishes"

/** No wishes yet. */
export const RoommateWishesNone: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(ORGANIZER_WISHES_URL), () =>
        HttpResponse.json(
          organizerRoommateWishesSchema.parse({
            candidates: ORGANIZER_WISHES.candidates,
            wishes: [],
          }),
        ),
      ),
    )
  },
  play: async (context) => {
    await showsHeading(NAME)(context)
    await expect(await context.canvas.findByText("Bez přání")).toBeVisible()
  },
}

/** The wishes failed to load: the rest of the detail stays, with a retry. */
export const RoommateWishesFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", ORGANIZER_WISHES_URL))
  },
  play: async (context) => {
    await showsHeading(NAME)(context)
    await expect(
      await context.canvas.findByText("Přání na spolubydlící se nepodařilo načíst"),
    ).toBeVisible()
  },
}

/** "Aktualizovat" also reloads the wishes, not only the registration. */
export const RoommateWishesRefreshed: Story = {
  beforeEach: ({ msw }) => {
    let requests = 0
    msw.use(
      http.get(apiUrl(ORGANIZER_WISHES_URL), () => {
        requests += 1
        return HttpResponse.json(
          requests === 1
            ? ORGANIZER_WISHES
            : organizerRoommateWishesSchema.parse({
                candidates: ORGANIZER_WISHES.candidates,
                wishes: [...ORGANIZER_WISHES.wishes, STORED_WISHES.candidates[0]],
              }),
        )
      }),
    )
  },
  play: async (context) => {
    await showsHeading(NAME)(context)
    await expect(
      await context.canvas.findByText("Barbora Kučerová, Kristýna Dvořáková"),
    ).toBeVisible()
    await refresh(context.canvas)
    await expect(
      await context.canvas.findByText("Barbora Kučerová, Kristýna Dvořáková, Adéla Horáková"),
    ).toBeVisible()
  },
}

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
    msw.use(...failsOnRefresh("get", DETAIL, makeRegistrationDetail()))
  },
  play: async (context) => {
    await showsHeading(NAME)(context)
    await refresh(context.canvas)
    await showsText(/z posledního úspěšného načtení/)
  },
}

/** A request waits for the organizer: approve or reject (F35-2a). */
export const PendingChange: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.registrationChanges([PENDING]))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "Schválit" })).toBeEnabled()
    await expect(canvas.getByRole("button", { name: "Zamítnout" })).toBeEnabled()
  },
}

/** The registration changed after the request: it can only be rejected. */
export const StaleChange: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.registrationChanges([{ ...PENDING, isStale: true }]))
  },
  play: async ({ canvas }) => {
    await showsText(/žádost proto nelze schválit/)
    await expect(canvas.getByRole("button", { name: "Schválit" })).toBeDisabled()
  },
}

export const DecisionFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.registrationChanges([PENDING]),
      ...failOn("post", `${DETAIL}/changes/:changeId/:decision`),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Schválit" }))
    await showsText("Rozhodnutí se nepodařilo uložit. Zkuste to prosím znovu.")
  },
}

/** Another organizer decided meanwhile. */
export const DecidedElsewhere: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.registrationChanges([PENDING]),
      ...failOn("post", `${DETAIL}/changes/:changeId/:decision`, 409, {
        code: "change_already_decided",
      }),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Schválit" }))
    await showsText("O žádosti už bylo rozhodnuto jinak. Načtěte stránku znovu.")
  },
}

/** Decided requests stay in the history of the registration. */
export const ChangeHistory: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.registrationChanges([
        { ...PENDING, status: "approved", decidedAt: "2027-03-12T08:30:00.000Z" },
      ]),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
    await expect(await canvas.findByText("Historie změn")).toBeVisible()
  },
}

/** A registration that was never changed: the history says so instead of vanishing. */
export const ChangeHistoryEmpty: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.registrationChanges([]))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
    await expect(await canvas.findByText("Přihláška zatím nebyla změněna")).toBeVisible()
  },
}

export const ChangesLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", `${DETAIL}/changes`))
  },
  play: () => showsText("Změny přihlášky se nepodařilo načíst"),
}

/** Detail přihlášky → Historie → E-maily: handed over, waiting for a retry and failed for good. */
export const EmailsWithFailure: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.registrationEmails())
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
    await expect(await canvas.findByText("Poskytovatel adresu příjemce odmítl.")).toBeVisible()
    await expect(canvas.getByText("Neodesláno")).toBeVisible()
    await expect(canvas.getByText("Čeká na opakování")).toBeVisible()
    await expect(canvas.getByText(/Poskytovatel zprávu nepřijal\. Další pokus/)).toBeVisible()
    // Accepted by the provider is not claimed to be delivered.
    await expect(canvas.getByText("Předáno poskytovateli")).toBeVisible()
    await expect(canvas.getByText("Potvrzení přihlášky")).toBeVisible()
  },
}

/** Nothing was sent yet: the card says so, and it is not mistaken for a failed load. */
export const EmailsNone: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
    await expect(
      await canvas.findByText("Účastníkovi zatím nebyl poslán žádný e-mail."),
    ).toBeVisible()
  },
}

export const EmailsLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", `${DETAIL}/emails`))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Historie" }))
    await expect(await canvas.findByText("E-maily se nepodařilo načíst")).toBeVisible()
    await expect(canvas.queryByText("Účastníkovi zatím nebyl poslán žádný e-mail.")).toBeNull()
  },
}

/** The answer needs the organizer's own decision about accommodation (F39-1). */
export const NeedsDetermination: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(DETAIL), () =>
        HttpResponse.json(
          makeRegistrationDetail({
            gender: "undisclosed",
            requiresManualAccommodation: true,
          }),
        ),
      ),
    )
  },
  play: () => showsText("Ubytování je potřeba určit ručně"),
}

export const RecordPaymentDialog: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Platby" }))
    const title = canvas.getByText("Platba", { exact: true }).getBoundingClientRect()
    const action = canvas.getByRole("button", { name: "Zaznamenat platbu" }).getBoundingClientRect()
    await expect(action.left).toBeGreaterThan(title.right)
    await expect(
      Math.abs((title.top + title.bottom) / 2 - (action.top + action.bottom) / 2),
    ).toBeLessThanOrEqual(1)
    const dialog = await openDialog(canvas, "Zaznamenat platbu")
    await expect(within(dialog).getByLabelText("Přijatá částka (Kč)")).toBeVisible()
  },
}

export const RecordPaymentFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", `${DETAIL}/payments`))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Platby" }))
    const dialog = await openDialog(canvas, "Zaznamenat platbu")
    await userEvent.type(within(dialog).getByLabelText("Přijatá částka (Kč)"), "1000")
    await userEvent.click(within(dialog).getByRole("button", { name: "Uložit platbu" }))
    await showsText("Platbu se nepodařilo uložit. Zůstatek se nezměnil, zkuste to prosím znovu.")
  },
}

/** The answers to the organizer's questions (#485); an optional one left unanswered. */
export const QuestionAnswers: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(DETAIL), () =>
        HttpResponse.json(
          makeRegistrationDetail({
            answers: [
              {
                questionId: SCHOOL.id,
                question: SCHOOL.label,
                isRequired: true,
                optionId: SCHOOL.options[1]!.id,
                option: SCHOOL.options[1]!.label,
              },
              {
                questionId: TROOP.id,
                question: TROOP.label,
                isRequired: false,
                optionId: null,
                option: null,
              },
            ],
          }),
        ),
      ),
    )
  },
  play: async (context) => {
    await showsHeading(NAME)(context)
    await userEvent.click(context.canvas.getByRole("tab", { name: "Údaje přihlášky" }))
    const answers = within(await context.canvas.findByRole("region", { name: "Otázky pořadatele" }))
    await expect(answers.getByText("ZŠ Dubová")).toBeVisible()
    await expect(answers.getByText("Neuvedeno")).toBeVisible()
  },
}

/** Opened from the evaluation: the terms point at that term (F38-1). */
export const OpenedFromEvaluation: Story = {
  args: { url: `${DETAIL_URL}?term=${TERM_ID}&fromTerm=${TERM_ID}` },
  play: async ({ canvas }) => {
    const current = (await canvas.findByText(TERM_LABEL)).closest("li")
    await expect(current).toHaveAttribute("aria-current", "true")
  },
}

async function cardsUseOneColumn(canvas: StoryContext["canvas"], tab: string) {
  const panel = await canvas.findByRole("tabpanel", { name: tab })
  const cards = Array.from(panel.querySelectorAll<HTMLElement>('[data-slot="card"]')).filter(
    (card) => !card.parentElement?.closest('[data-slot="card"]'),
  )
  for (let index = 1; index < cards.length; index += 1) {
    const previous = cards[index - 1]!.getBoundingClientRect()
    const current = cards[index]!.getBoundingClientRect()
    await expect(current.left).toBeCloseTo(previous.left, 0)
    await expect(current.right).toBeCloseTo(previous.right, 0)
    await expect(current.top).toBeGreaterThanOrEqual(previous.bottom)
  }
}

/** Tabs separate stay/payment, personal details and history; pending requests stay visible. */
export const TabbedDetail: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.registrationChanges([PENDING]))
  },
  play: async (context) => {
    await showsHeading(NAME)(context)
    const { canvas } = context
    await expect(canvas.getByRole("tab", { name: "Pobyt" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await cardsUseOneColumn(canvas, "Pobyt")
    await expect(canvas.queryByRole("region", { name: "Platby" })).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole("tab", { name: "Platby" }))
    const payment = within(await canvas.findByRole("region", { name: "Platby" }))
    await expect(payment.getByRole("button", { name: "Zaznamenat platbu" })).toBeVisible()
    await expect(payment.getByText("Zbývá zaplatit")).toBeVisible()
    await cardsUseOneColumn(canvas, "Platby")
    await expect(canvas.getByText("Přijaté platby").closest("#platby")).not.toBeNull()
    await expect(canvas.queryByRole("region", { name: "Kontakt" })).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole("tab", { name: "Údaje přihlášky" }))
    const contact = within(await canvas.findByRole("region", { name: "Kontakt" }))
    await expect(
      contact.getByRole("link", { name: makeRegistrationDetail().email }),
    ).toHaveAttribute("href", `mailto:${makeRegistrationDetail().email}`)
    await cardsUseOneColumn(canvas, "Údaje přihlášky")
    await expect(canvas.queryByRole("region", { name: "Platby" })).not.toBeInTheDocument()
    await expect(await canvas.findByRole("button", { name: "Schválit" })).toBeVisible()
    await userEvent.click(canvas.getByRole("tab", { name: "Historie" }))
    await expect(await canvas.findByText("Historie změn")).toBeVisible()
    await cardsUseOneColumn(canvas, "Historie")
    await expect(await canvas.findByRole("button", { name: "Schválit" })).toBeVisible()
    await expect(canvas.getByRole("link", { name: "Napsat e-mail" })).toHaveAttribute(
      "href",
      `mailto:${makeRegistrationDetail().email}`,
    )
    await userEvent.click(canvas.getByRole("tab", { name: "Pobyt" }))
    await expect(
      canvas.queryByRole("button", { name: "Zaznamenat platbu" }),
    ).not.toBeInTheDocument()
    await expect(await canvas.findByText(TERM_LABEL)).toBeVisible()
    await fitsTheWindow()
  },
}

export const DetailsDeepLink: Story = {
  args: { url: `${DETAIL_URL}?tab=details` },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Údaje přihlášky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(await canvas.findByRole("region", { name: "Kontakt" })).toBeVisible()
  },
}

export const HistoryDeepLink: Story = {
  args: { url: `${DETAIL_URL}?tab=history` },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Historie" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(await canvas.findByText("Historie změn")).toBeVisible()
  },
}

export const OpenedAtPayments: Story = {
  args: { url: `${DETAIL_URL}#platby` },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Platby" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(await canvas.findByRole("button", { name: "Zaznamenat platbu" })).toBeVisible()
    await expect(canvas.getByText("Přijaté platby").closest("#platby")).not.toBeNull()
  },
}

/** A link from the meal notes (S5-04) brings the diet into view. */
export const OpenedAtDiet: Story = {
  args: { url: `${DETAIL_URL}#strava` },
  play: async ({ canvas }) => {
    const diet = await canvas.findByText("Strava", { selector: "dt" })
    await expect(diet.closest("#strava")).not.toBeNull()
    await waitFor(
      async () => {
        const { top, bottom } = diet.getBoundingClientRect()
        await expect(top).toBeGreaterThanOrEqual(0)
        await expect(bottom).toBeLessThanOrEqual(window.innerHeight)
      },
      { timeout: 5000 },
    )
  },
}

const LONG_NAME = "Maximilián Alexandr Procházka-Dvořáček"
const longContent = () =>
  http.get(apiUrl(DETAIL), () =>
    HttpResponse.json(
      makeRegistrationDetail({
        firstName: "Maximilián Alexandr",
        lastName: "Procházka-Dvořáček",
        email: "maximilian.alexandr.prochazka-dvoracek@velmi-dlouha-domena-oddilu.example.cz",
        terms: [TERM_JULY, TERM_AUGUST],
        amountDueMinor: 12_450_000,
        paidMinor: 150_000,
        balanceMinor: 12_300_000,
        paymentState: "partial",
        answers: [
          {
            questionId: SCHOOL.id,
            question: SCHOOL.label,
            isRequired: true,
            optionId: SCHOOL.options[1]!.id,
            option: SCHOOL.options[1]!.label,
          },
          {
            questionId: TROOP.id,
            question: TROOP.label,
            isRequired: false,
            optionId: null,
            option: null,
          },
        ],
        needs: {
          transportThere: "own",
          transportThereNote: "Přiveze ho babička v sobotu dopoledne, asi kolem desáté hodiny.",
          transportBack: "shared",
          transportBackNote: "",
          hasNoDietRestriction: false,
          diet: ["vegetarian", "gluten_free"],
          dietNote: "Nejí houby ani ořechy; při kontaktu s ořechy má silnou alergickou reakci.",
          health:
            "Astma – inhalátor nosí stále u sebe.\nAlergie na pyl a roztoče, užívá antihistaminika.",
        },
      }),
    ),
  )

/** The short values sit side by side; the remaining amount and its action open the page (S5-T07). */
async function groupsLongContent({ canvas }: Pick<StoryContext, "canvas">) {
  await showsHeading(LONG_NAME)({ canvas })
  await userEvent.click(canvas.getByRole("tab", { name: "Platby" }))
  const aside = within(await canvas.findByRole("region", { name: "Platby" }))
  await cardsUseOneColumn(canvas, "Platby")
  for (const element of [
    aside.getByText("Zbývá zaplatit"),
    aside.getByRole("button", { name: "Zaznamenat platbu" }),
  ]) {
    await expect(element.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)
  }
  await userEvent.click(canvas.getByRole("tab", { name: "Údaje přihlášky" }))
  const answers = within(await canvas.findByRole("region", { name: "Otázky pořadatele" }))
  await cardsUseOneColumn(canvas, "Údaje přihlášky")
  const [school, troop] = [answers.getByText(SCHOOL.label), answers.getByText(TROOP.label)]
  await expect(school.getBoundingClientRect().top).toBe(troop.getBoundingClientRect().top)
  const [there, back] = [
    canvas.getByText("Doprava tam", { selector: "dt" }),
    canvas.getByText("Doprava zpět", { selector: "dt" }),
  ]
  await expect(there.getBoundingClientRect().top).toBe(back.getBoundingClientRect().top)
  // The diets read as plain text, the note on its own line (S5-T08).
  const diet = canvas.getByText("Strava", { selector: "dt" }).nextElementSibling!
  await expect(within(diet as HTMLElement).getByText("Vegetariánská, Bezlepková")).toBeVisible()
  await expect(diet.querySelector('[data-slot="badge"]')).toBeNull()
  await userEvent.click(canvas.getByRole("tab", { name: "Pobyt" }))
  const gender = await canvas.findByText("Pohlaví pro ubytování", { selector: "dt" })
  const wishes = await canvas.findByText("Přání na spolubydlící", { selector: "dt" })
  await expect(gender.getBoundingClientRect().top).toBe(wishes.getBoundingClientRect().top)
  await cardsUseOneColumn(canvas, "Pobyt")
  await fitsTheWindow()
}

/** At 1024 px in the dark theme, with a long name, e-mail, amounts and answers. */
export const LongContentAt1024Dark: Story = {
  globals: { ...AT_1024, theme: "dark" },
  beforeEach: ({ msw }) => {
    msw.use(longContent())
  },
  play: groupsLongContent,
}

/** At 1440 px, with long content. */
export const LongContentAt1440: Story = {
  globals: AT_1440,
  beforeEach: ({ msw }) => {
    msw.use(longContent())
  },
  play: groupsLongContent,
}

/** At 1920 px, with long content. */
export const LongContentAt1920: Story = {
  globals: AT_1920,
  beforeEach: ({ msw }) => {
    msw.use(longContent())
  },
  play: groupsLongContent,
}

/** Tab keyboard navigation opens the corresponding panel at the narrow organizer width. */
export const KeyboardTabs: Story = {
  globals: { ...AT_1024, theme: "dark" },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Pobyt" }))
    await userEvent.keyboard("{ArrowRight}")
    await expect(await canvas.findByRole("tab", { name: "Platby" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await userEvent.keyboard("{ArrowRight}")
    await expect(await canvas.findByRole("tab", { name: "Údaje přihlášky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(await canvas.findByRole("region", { name: "Kontakt" })).toBeVisible()
    await userEvent.keyboard("{ArrowRight}")
    await expect(await canvas.findByRole("tab", { name: "Historie" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(await canvas.findByText("Historie změn")).toBeVisible()
    await fitsTheWindow()
  },
}

export const InvalidTab: Story = {
  args: { url: `${DETAIL_URL}?tab=invalid` },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Pobyt" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(await canvas.findByText(TERM_LABEL)).toBeVisible()
  },
}
