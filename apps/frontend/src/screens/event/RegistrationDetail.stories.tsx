import type { Meta, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { apiUrl, failOn, failsOnRefresh } from "@/screens/msw"
import { eventUrl, organizerBackend, screenMeta, showsHeading } from "@/screens/screenMeta"
import { openDialog, refresh, showsText } from "@/screens/steps"

import { organizerRoommateWishesSchema } from "@/features/registrations/api/roommateWishSchemas"
import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import { SCHOOL, TROOP } from "@/features/registrations/fixtures/questions"
import { makeOwnChange } from "@/features/registrations/fixtures/registrationChanges"
import { makeRegistrationDetail, TERM_JULY } from "@/features/registrations/fixtures/registrations"
import { ORGANIZER_WISHES, STORED_WISHES } from "@/features/registrations/fixtures/roommateWishes"

const REGISTRATION_ID = makeRegistrationDetail().id
const DETAIL = "/organizations/:organizationId/events/:eventId/registrations/:registrationId"
const NAME = "Anna Nováková"
const TERM_ID = TERM_JULY.termId
const TERM_LABEL = TERM_JULY.label
const PENDING = makeOwnChange({ registrationId: REGISTRATION_ID })

const detailUrl = (tab: string, search = "") =>
  eventUrl(`/registrations/${REGISTRATION_ID}?tab=${tab}${search}`)

const meta = {
  title: "Screens/Event/RegistrationDetail",
  ...screenMeta,
  args: { url: eventUrl(`/registrations/${REGISTRATION_ID}`) },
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
  args: { url: detailUrl("needs") },
  play: async (context) => {
    await showsHeading(NAME)(context)
    const edit = context.canvas.getByRole("link", { name: "Upravit přihlášku" })
    await expect(edit).toHaveAttribute("href", expect.stringMatching(/\/edit$/))
    const needs = await context.canvas.findByText("Doprava, strava a zdraví")
    await expect(
      within(needs.closest<HTMLElement>('[data-slot="card"]')!).queryByRole("button"),
    ).not.toBeInTheDocument()
  },
}

/** Historie změn names who changed the registration and keeps the old and new values (F10-1). */
export const ChangeHistoryAuthors: Story = {
  args: { url: detailUrl("history") },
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
  args: { url: detailUrl("accommodation") },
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
  args: { url: detailUrl("accommodation") },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(ORGANIZER_WISHES_URL), () =>
        HttpResponse.json(organizerRoommateWishesSchema.parse({ wishes: [] })),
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
  args: { url: detailUrl("accommodation") },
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
  args: { url: detailUrl("accommodation") },
  beforeEach: ({ msw }) => {
    let requests = 0
    msw.use(
      http.get(apiUrl(ORGANIZER_WISHES_URL), () => {
        requests += 1
        return HttpResponse.json(
          requests === 1
            ? ORGANIZER_WISHES
            : organizerRoommateWishesSchema.parse({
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
  args: { url: detailUrl("history") },
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.registrationChanges([
        { ...PENDING, status: "approved", decidedAt: "2027-03-12T08:30:00.000Z" },
      ]),
    )
  },
  play: () => showsText("Historie změn"),
}

/** A registration that was never changed: the history says so instead of vanishing. */
export const ChangeHistoryEmpty: Story = {
  args: { url: detailUrl("history") },
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.registrationChanges([]))
  },
  play: () => showsText("Přihláška zatím nebyla změněna"),
}

export const ChangesLoadFailed: Story = {
  args: { url: detailUrl("history") },
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", `${DETAIL}/changes`))
  },
  play: () => showsText("Změny přihlášky se nepodařilo načíst"),
}

/** The answer needs the organizer's own decision about accommodation (F39-1). */
export const NeedsDetermination: Story = {
  args: { url: detailUrl("accommodation") },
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
  args: { url: detailUrl("payments") },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Zaznamenat platbu")
    await expect(within(dialog).getByLabelText("Přijatá částka (Kč)")).toBeVisible()
  },
}

export const RecordPaymentFailed: Story = {
  args: { url: detailUrl("payments") },
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", `${DETAIL}/payments`))
  },
  play: async ({ canvas }) => {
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
    const answers = within(context.canvas.getByRole("region", { name: "Otázky pořadatele" }))
    await expect(answers.getByText("ZŠ Dubová")).toBeVisible()
    await expect(answers.getByText("Neuvedeno")).toBeVisible()
  },
}

/** Opened from the evaluation: the Termíny tab points at that term (F38-1). */
export const OpenedFromEvaluation: Story = {
  args: { url: detailUrl("terms", `&term=${TERM_ID}&fromTerm=${TERM_ID}`) },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Termíny", selected: true })).toBeVisible()
    const current = canvas.getByText(TERM_LABEL).closest("li")
    await expect(current).toHaveAttribute("aria-current", "true")
  },
}

/** An unknown tab in the link opens the personal data. */
export const UnknownTab: Story = {
  args: { url: detailUrl("neexistuje") },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("tab", { name: "Osobní údaje", selected: true }),
    ).toBeVisible()
  },
}

/** The summary and a waiting request stay above every tab. */
export const TabsKeepSummary: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.registrationChanges([PENDING]))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Platby" }, { timeout: 5000 }))
    await expect(canvas.getByRole("tab", { name: "Platby", selected: true })).toBeVisible()
    await expect(await canvas.findByRole("button", { name: "Schválit" })).toBeVisible()
    await expect(canvas.getByText(/Potvrzené \d+ · Čekající \d+/)).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Zaznamenat platbu" })).toBeVisible()
  },
}

/** A link from the meal notes (S5-04) opens Potřeby and brings the diet into view. */
export const OpenedAtDiet: Story = {
  args: { url: `${detailUrl("needs")}#strava` },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("tab", { name: "Potřeby" }, { timeout: 5000 }),
    ).toHaveAttribute("aria-selected", "true")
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
