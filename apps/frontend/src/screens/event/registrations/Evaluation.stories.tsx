import type { Meta, StoryObj } from "@storybook/react-vite"
import { delay, http, HttpResponse } from "msw"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { apiUrl, failOn, neverAnswer } from "@/screens/msw"
import { eventUrl, organizerBackend, screenMeta, showsHeading } from "@/screens/screenMeta"
import { openDialog, openRowMenu, showsText } from "@/screens/steps"

import {
  makeRuns,
  makeTermEvaluation,
  makeUnevaluatedTerm,
} from "@/features/accommodation/fixtures/evaluation"
import { accommodationHandlers } from "@/features/accommodation/fixtures/handlers"
import { OPEN_EVENT } from "@/features/events/fixtures/events"
import { eventHandlers } from "@/features/events/fixtures/handlers"
import { ORGANIZATION } from "@/features/organizations/fixtures/organizations"
import { planHandlers } from "@/features/plans/fixtures/handlers"
import { FREE_PLAN } from "@/features/plans/fixtures/plans"

const meta = {
  title: "Screens/Event/Registrations/Evaluation",
  ...screenMeta,
  args: { url: eventUrl("/registrations?view=evaluation") },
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

function textRight(element: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect().right
}

/** Přihlášky → Vyhodnocení: the current proposal of Turnus 1 with its queues and order (S3-01). */
export const Evaluation: StoryObj<typeof meta> = {
  play: async (context) => {
    await showsHeading("Pořadí")(context)
    const { canvas } = context
    await expect(canvas.getByRole("columnheader", { name: "Navržení k přijetí" })).toBeVisible()
    const row = within(canvas.getByRole("row", { name: /Anna Procházková/ }))
    const status = within(row.getByRole("cell", { name: /^Náhradník$/ })).getByText("Náhradník")
    const proposal = within(row.getByRole("cell", { name: /^Vhodný$/ })).getByText("Vhodný")
    await expect(
      Math.abs(textLeft(status) - textLeft(canvas.getByRole("columnheader", { name: "Stav" }))),
    ).toBeLessThanOrEqual(1)
    await expect(
      Math.abs(textLeft(proposal) - textLeft(canvas.getByRole("columnheader", { name: "Návrh" }))),
    ).toBeLessThanOrEqual(1)

    const queues = within(canvas.getByRole("region", { name: "Fronty" }))
    const queueRow = within(queues.getByRole("row", { name: /Žena/ }))
    const queueHeadings = [
      "Čekají na rozhodnutí",
      "Náhradníci",
      "Navržení k přijetí",
      "Neubytovatelní",
    ]
    for (const [index, label] of queueHeadings.entries()) {
      const heading = queues.getByRole("columnheader", { name: label })
      const count = within(queueRow.getAllByRole("cell")[index + 1]!).getByText(/^\d+$/)
      await expect(count).toHaveClass("font-mono", "tabular-nums")
      await expect(Math.abs(textRight(count) - textRight(heading))).toBeLessThanOrEqual(1)
    }

    const rank = canvas.getByRole("columnheader", { name: "Pořadí" })
    const inset = textLeft(rank) - rank.getBoundingClientRect().left
    await expect(inset).toBeCloseTo(parseFloat(getComputedStyle(rank).paddingLeft))
  },
}

type Story = StoryObj<typeof meta>

const BASE = "/organizations/:organizationId/events/:eventId/accommodation"
const TERM = `${BASE}/terms/:termId`
/** The term's evaluation, changed for one story. */
const evaluation = (
  overrides: Parameters<typeof makeTermEvaluation>[0],
): Pick<Story, "beforeEach"> => ({
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termEvaluation(makeTermEvaluation(overrides)))
  },
})

export const Loading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", `${TERM}/evaluation`))
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("status", { name: "Načítání vyhodnocení termínu" }),
    ).toBeVisible()
    // The term tabs stay, so another term can be picked (S4-01).
    await expect(canvas.getByRole("tab", { name: "Turnus 2" })).toBeVisible()
  },
}

/**
 * Another term is loading: its tabs stay and the placeholder keeps the page
 * height, so the organizer stays where they were (S4-01).
 */
export const SwitchingTerm: Story = {
  beforeEach: ({ msw }) => {
    const [, second] = OPEN_EVENT.terms
    msw.use(
      // Only the second term never answers; the first falls through to the backend.
      http.get(apiUrl(`${TERM}/evaluation`), async ({ params }) => {
        if (params.termId !== second?.id) return undefined
        await delay("infinite")
      }),
    )
  },
  play: async (context) => {
    await showsHeading("Pořadí")(context)
    const { canvas } = context
    await userEvent.click(canvas.getByRole("tab", { name: "Turnus 2" }))
    await expect(
      await canvas.findByRole("status", { name: "Načítání vyhodnocení termínu" }),
    ).toBeVisible()
    await expect(canvas.getByRole("tab", { name: "Turnus 2" })).toHaveAttribute(
      "data-state",
      "active",
    )
  },
}

export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", `${TERM}/evaluation`))
  },
  play: () => showsText("Vyhodnocení termínu se nepodařilo načíst"),
}

/** One queue of the hard attribute, from the URL. */
export const QueueDetail: Story = {
  args: { url: eventUrl("/registrations?view=evaluation&queue=female") },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: /^Žena/ })).toHaveAttribute(
      "data-state",
      "active",
    )
  },
}

export const NeverEvaluated: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termEvaluation(makeUnevaluatedTerm()))
  },
  play: async ({ canvas }) => {
    await showsText("Návrh zatím není vytvořen")
    await expect(
      canvas.getByText(
        "Návrh doporučí, koho přijmout podle kapacity a pravidel. Účast potvrdíte vy.",
      ),
    ).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Vytvořit návrh" })).toBeEnabled()
    await expect(canvas.queryByRole("columnheader", { name: "Návrh" })).not.toBeInTheDocument()
    await expect(
      canvas.queryByRole("columnheader", { name: "Navržení k přijetí" }),
    ).not.toBeInTheDocument()
  },
}

export const Recalculating: Story = {
  ...evaluation({ status: "running" }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "Přepočítává se…" })).toBeDisabled()
  },
}

/** The inputs changed since the run: no bulk confirmation until recalculated. */
export const StaleProposal: Story = {
  ...evaluation({ status: "stale" }),
  play: () =>
    showsText(
      "Podklady se od výpočtu změnily. Návrh nelze hromadně potvrdit, dokud se nepřepočítá.",
    ),
}

export const RunFailed: Story = {
  ...evaluation({ status: "failed" }),
  play: () => showsText("Výpočet se nezdařil"),
}

export const RunTimedOut: Story = {
  ...evaluation({ status: "timeout" }),
  play: () => showsText("Výpočet nedoběhl v časovém limitu"),
}

/** Confirmed participants no longer fit the rooms. */
export const Conflict: Story = {
  ...evaluation({
    status: "infeasible",
    conflict: {
      constraint: "capacity",
      confirmed: [
        {
          registrationId: "0190c0de-0000-7000-8000-000000000601",
          firstName: "Tereza",
          lastName: "Nováková",
        },
      ],
    },
  }),
  play: () => showsText("Potvrzení účastníci se nevejdou do dostupných pokojů"),
}

export const RecalculateFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", `${TERM}/evaluation`, 404, { message: "Záznam není dostupný" }))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Přepočítat" }))
    await showsText("Přepočet se nepodařilo spustit")
  },
}

export const HistoryLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", `${TERM}/order/moves`))
  },
  play: () => showsText("Historii se nepodařilo načíst"),
}

/** The history comes a page at a time; the older entries are loaded on request. */
export const HistoryOlderEntries: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termRuns(makeRuns(), 1))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Zobrazit starší záznamy" }))
    await waitFor(() => expect(canvas.getAllByText(/Vyhodnocení · /)).toHaveLength(2))
    await expect(canvas.queryByRole("button", { name: "Zobrazit starší záznamy" })).toBeNull()
  },
}

/** Older entries fail to load: the shown ones stay and a retry loads them. */
export const HistoryOlderEntriesFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termRunsNextPageFailedOnce(makeRuns(), 1))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Zobrazit starší záznamy" }))
    await showsText("Starší záznamy se nepodařilo načíst")
    await expect(canvas.getAllByText(/Vyhodnocení · /)).toHaveLength(1)
    await userEvent.click(canvas.getByRole("button", { name: "Zkusit znovu" }))
    await waitFor(() => expect(canvas.getAllByText(/Vyhodnocení · /)).toHaveLength(2))
  },
}

export const RunEvidence: Story = {
  play: async () => {
    const [evidence] = await screen.findAllByRole("button", { name: "Doklad" }, { timeout: 5000 })
    await userEvent.click(evidence!)
    await showsText("Chatka Sova")
  },
}

export const BulkConfirmReview: Story = {
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Potvrdit navržené (3)", "Potvrdit navržené")
    await expect(within(dialog).getByRole("button", { name: "Potvrdit 3 účasti" })).toBeVisible()
  },
}

export const BulkConfirmFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", `${TERM}/confirmations`))
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Potvrdit navržené (3)", "Potvrdit navržené")
    await userEvent.click(within(dialog).getByRole("button", { name: "Potvrdit 3 účasti" }))
    await showsText("Potvrzení se nepodařilo uložit")
  },
}

export const BulkConfirmStale: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", `${TERM}/confirmations`, 409, {
        code: "proposal_stale",
        message: "Podklady se změnily. Nikdo nebyl potvrzen, načtěte aktuální návrh.",
      }),
    )
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Potvrdit navržené (3)", "Potvrdit navržené")
    await userEvent.click(within(dialog).getByRole("button", { name: "Potvrdit 3 účasti" }))
    await showsText("Návrh je neaktuální, nikdo nebyl potvrzen")
  },
}

const PARTICIPANT_LIMIT = {
  code: "free_participant_limit" as const,
  message:
    "Ve Free lze v akci potvrdit nejvýše 25 účastníků a potvrzených je 24. " +
    "Nikdo nebyl potvrzen; další potvrzení vyžaduje Premium.",
}

/** Free allows no more confirmed people: nobody is confirmed and the reason is shown, not a retry. */
export const BulkConfirmOverFreeLimit: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", `${TERM}/confirmations`, 403, PARTICIPANT_LIMIT))
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Potvrdit navržené (3)", "Potvrdit navržené")
    await userEvent.click(within(dialog).getByRole("button", { name: "Potvrdit 3 účasti" }))
    await showsText("Nikdo nebyl potvrzen")
    await showsText(PARTICIPANT_LIMIT.message)
    await expect(within(dialog).queryByRole("button", { name: /Potvrdit/ })).not.toBeInTheDocument()
    await expect(within(dialog).getByRole("button", { name: "Zavřít" })).toBeVisible()
    await userEvent.click(within(dialog).getByRole("button", { name: "Přejít na Premium" }))
    const offer = await screen.findByRole("dialog", {
      name: "Limit potvrzených účastníků ve Free je vyčerpaný",
    })
    await expect(within(offer).getByRole("link", { name: /Vybrat tarif/ })).toHaveAttribute(
      "href",
      `/organizations/${ORGANIZATION.id}/settings?eventId=${OPEN_EVENT.id}`,
    )
    await userEvent.click(within(offer).getByRole("button", { name: "Teď ne" }))
    // Closing the offer keeps the refusal open as it was.
    await showsText("Nikdo nebyl potvrzen")
  },
}

/** One confirmation over the Free limit says why it was not saved. */
export const DecisionOverFreeLimit: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", `${TERM}/registrations/:registrationId/decision`, 403, {
        code: "free_participant_limit",
        message:
          "Ve Free lze v akci potvrdit nejvýše 25 účastníků a potvrzených je 25. " +
          "Nikdo nebyl potvrzen; další potvrzení vyžaduje Premium.",
      }),
    )
  },
  play: async ({ canvas }) => {
    const menu = await openRowMenu(canvas, "Lucie Sedláčková")
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Potvrdit účast" }))
    const dialog = await screen.findByRole("dialog", { name: "Potvrdit účast" })
    await userEvent.click(within(dialog).getByRole("button", { name: "Potvrdit účast" }))
    await showsText("Účast nebyla potvrzena")
    await showsText(/potvrzených je 25/)
    await expect(within(dialog).getByRole("button", { name: "Přejít na Premium" })).toBeVisible()
  },
}

/** A capacity check refused one decision. */
export const DecisionRejected: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", `${TERM}/registrations/:registrationId/decision`, 409, {
        code: "no_capacity",
        message: "V termínu není dost volné kapacity, účast nebyla potvrzena.",
      }),
    )
  },
  play: async ({ canvas }) => {
    const menu = await openRowMenu(canvas, "Lucie Sedláčková")
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Potvrdit účast" }))
    const dialog = await screen.findByRole("dialog", { name: "Potvrdit účast" })
    await userEvent.click(within(dialog).getByRole("button", { name: "Potvrdit účast" }))
    await showsText("Účast nebyla potvrzena")
    await expect(within(dialog).queryByRole("button", { name: "Přejít na Premium" })).toBeNull()
  },
}

/** "Určit ubytování" sends nothing without a value and a reason. */
export const DetermineInvalid: Story = {
  play: async ({ canvas }) => {
    const menu = await openRowMenu(canvas, "Alex Šimek")
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Určit ubytování" }))
    const dialog = await screen.findByRole("dialog", { name: "Určit ubytování" })
    await userEvent.click(within(dialog).getByRole("button", { name: "Uložit určení" }))
    await showsText("Vyberte hodnotu.")
    await showsText("Uveďte důvod.")
  },
}

export const MoveInvalid: Story = {
  play: async ({ canvas }) => {
    const menu = await openRowMenu(canvas, "Tereza Nováková")
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Změnit pořadí" }))
    const dialog = await screen.findByRole("dialog", { name: "Změnit pořadí: Tereza Nováková" })
    await userEvent.click(within(dialog).getByRole("button", { name: "Pokračovat" }))
    await showsText("Uveďte důvod změny pořadí.")
  },
}

/** Nobody of those waiting fits: nothing to confirm at once. */
export const NoneSuitable: Story = {
  ...evaluation({
    order: makeTermEvaluation().order.map((entry) => ({ ...entry, result: "unsuitable" })),
  }),
  play: () => showsText("Zatím není nikdo navržen k přijetí"),
}

export const NobodyWaiting: Story = {
  ...evaluation({ order: [], queues: [], manualCount: 0 }),
  play: () => showsText("V termínu nikdo nečeká na rozhodnutí ani na místo"),
}

export const HistoryEmpty: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(`${TERM}/runs`), () => HttpResponse.json({ runs: [], nextCursor: null })),
      http.get(apiUrl(`${TERM}/order/moves`), () => HttpResponse.json([])),
    )
  },
  play: () => showsText("Historie zatím neobsahuje záznamy"),
}

export const DecisionFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", `${TERM}/registrations/:registrationId/decision`))
  },
  play: async ({ canvas }) => {
    const menu = await openRowMenu(canvas, "Lucie Sedláčková")
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Potvrdit účast" }))
    const dialog = await screen.findByRole("dialog", { name: "Potvrdit účast" })
    await userEvent.click(within(dialog).getByRole("button", { name: "Potvrdit účast" }))
    await showsText("Stav účasti ani platby se nezměnily. Zkuste to prosím znovu.")
  },
}

/** The event has no term to evaluate. */
export const NoTerms: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...eventHandlers.detail({ ...OPEN_EVENT, terms: [] }))
  },
  play: () => showsText("Akce zatím nemá žádný termín"),
}

const freeUsage = (confirmedParticipants: number) =>
  planHandlers.event({ ...FREE_PLAN, usage: { events: 1, confirmedParticipants } })

/** In Free the event's confirmed people are counted against its limit; nobody yet is 0 z 25. */
export const FreeUsage: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...freeUsage(0))
  },
  play: async ({ canvas }) => {
    await showsText("Potvrzení účastníci ve Free")
    await showsText("0 z 25")
    await expect(canvas.queryByRole("button", { name: "Přejít na Premium" })).toBeNull()
  },
}

/** The limit is reached: applications still come, further confirmations need Premium. */
export const FreeUsageReached: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...freeUsage(25))
  },
  play: async ({ canvas }) => {
    await showsText("25 z 25")
    await showsText(/další potvrzení ale vyžaduje Premium/)
    await userEvent.click(await canvas.findByRole("button", { name: "Přejít na Premium" }))
    const dialog = await screen.findByRole("dialog", {
      name: "Limit potvrzených účastníků ve Free je vyčerpaný",
    })
    // The dialog fades in.
    await waitFor(() =>
      expect(within(dialog).getByText("Akce a potvrzení účastníci bez limitů Free")).toBeVisible(),
    )
  },
}

/** A plan that fails to load is not shown as no use. */
export const FreeUsageLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", "/organizations/:organizationId/events/:eventId/plan"))
  },
  play: async ({ canvas }) => {
    await showsText("Využití Free se nepodařilo načíst")
    await expect(canvas.queryByText(/z 25/)).toBeNull()
  },
}

/** A confirmation reloads the count. */
export const FreeUsageAfterConfirmation: Story = {
  beforeEach: ({ msw }) => {
    let confirmed = 3
    msw.use(
      http.get(apiUrl("/organizations/:organizationId/events/:eventId/plan"), () =>
        HttpResponse.json({ ...FREE_PLAN, usage: { events: 1, confirmedParticipants: confirmed } }),
      ),
      http.post(apiUrl(`${TERM}/registrations/:registrationId/decision`), () => {
        confirmed += 1
        return HttpResponse.json({ status: "confirmed" })
      }),
    )
  },
  play: async ({ canvas }) => {
    await showsText("3 z 25")
    const menu = await openRowMenu(canvas, "Lucie Sedláčková")
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Potvrdit účast" }))
    const dialog = await screen.findByRole("dialog", { name: "Potvrdit účast" })
    await userEvent.click(within(dialog).getByRole("button", { name: "Potvrdit účast" }))
    await showsText("4 z 25")
  },
}
