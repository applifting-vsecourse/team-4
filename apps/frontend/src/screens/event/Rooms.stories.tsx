import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { toast } from "sonner"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { formatCalendarRange } from "@/lib/date"
import { apiUrl, failOn, failsOnRefresh, neverAnswer } from "@/screens/msw"
import {
  AT_1024,
  AT_1440,
  AT_1920,
  eventUrl,
  organizerBackend,
  screenMeta,
} from "@/screens/screenMeta"
import { openDialog, refresh, showsText } from "@/screens/steps"

import type { TermRoomProposalData } from "@/features/accommodation/api/roomProposalSchemas"
import { accommodationHandlers } from "@/features/accommodation/fixtures/handlers"
import {
  makeRoomProposalPreferences,
  makeTermRoomProposal,
  type ProposalPreset,
} from "@/features/accommodation/fixtures/roomProposal"
import { OPEN_EVENT } from "@/features/events/fixtures/events"
import { eventHandlers } from "@/features/events/fixtures/handlers"
import { planHandlers } from "@/features/plans/fixtures/handlers"
import { FREE_PLAN } from "@/features/plans/fixtures/plans"
import { OCCUPANCY_STATES, ROOMS_OVERVIEW } from "@/features/rooms/fixtures/rooms"

const ROOMS = "/organizations/:organizationId/events/:eventId/rooms"
const [JULY] = ROOMS_OVERVIEW.terms
const roomsUrl = eventUrl("/rooms?tab=rooms")
const splitUrl = eventUrl("/rooms?tab=split&view=proposal")
const assignmentUrl = eventUrl("/rooms?tab=split&view=assignment")

const meta = {
  title: "Screens/Event/Rooms",
  ...screenMeta,
  args: { url: eventUrl("/rooms?tab=occupancy") },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

type Canvas = StoryContext["canvas"]

const overview = (rooms: typeof ROOMS_OVERVIEW.rooms) => [
  http.get(apiUrl(ROOMS), () => HttpResponse.json({ ...ROOMS_OVERVIEW, rooms })),
]

/** Rooms, beds and occupancy per term (S2-05, S2-10). */
export const Rooms: Story = {
  globals: { viewport: { value: "organizer1024", isRotated: false } },
  play: async (context) => {
    await expect(window.innerWidth).toBe(1024)
    const { canvas, userEvent: user } = context
    const selectedTab = await canvas.findByRole("tab", { name: "Obsazenost" })
    await expect(selectedTab).toHaveAttribute("aria-selected", "true")
    const roomsTab = canvas.getByRole("tab", { name: "Pokoje a kapacity" })
    await expect(getComputedStyle(selectedTab).backgroundColor).not.toBe(
      getComputedStyle(roomsTab).backgroundColor,
    )
    const occupancy = await canvas.findByRole("region", { name: "Obsazenost po termínech" })
    await expect(occupancy).toBeVisible()
    await expect(within(occupancy).getAllByRole("region", { name: /^Termín / })).toHaveLength(
      ROOMS_OVERVIEW.terms.length,
    )
    await expect(within(occupancy).queryByRole("table")).toBeNull()

    const navigation = canvas.getByRole("navigation", { name: "Navigace organizace a akce" })
    const header = navigation.closest("header")!
    const nav = within(navigation)
    const roomsLink = nav.getByRole("link", { name: "Ubytování" })
    const settingsLink = nav.getByRole("link", { name: "Nastavení" })
    await document.fonts.ready
    const navGeometry = () =>
      nav.getAllByRole("link").map((link) => ({ left: link.offsetLeft, width: link.offsetWidth }))
    const before = navGeometry()

    window.scrollTo({ top: 64, behavior: "instant" })
    try {
      await expect(window.scrollY).toBeGreaterThan(0)
      await expect(navigation.getBoundingClientRect().top).toBeGreaterThan(0)
      await expect(header.getBoundingClientRect().top).toBe(0)
    } finally {
      window.scrollTo({ top: 0, behavior: "instant" })
    }

    await user.click(settingsLink)
    await expect(await canvas.findByRole("heading", { name: "Termíny a ceny" })).toBeVisible()
    await expect(settingsLink).toHaveAttribute("aria-current", "page")
    await expect(navGeometry()).toEqual(before)
    await user.click(roomsLink)
    await expect(await canvas.findByRole("tab", { name: "Obsazenost" })).toBeVisible()
  },
}

/** The card of a term on the Obsazenost tab. */
const termCard = async (canvas: Canvas, label: string) =>
  within(await canvas.findByRole("region", { name: `Termín ${label}` }, { timeout: 5000 }))

/** The deciding figure of a card: the number under "Volná místa". */
const freePlaces = (card: Awaited<ReturnType<typeof termCard>>) =>
  card.getByText("Volná místa").nextElementSibling!

const [, , LONG, WEEKEND, AUTUMN] = OCCUPANCY_STATES.terms

/**
 * Term cards at a width (#536): every state reads at a glance, the cards fill
 * the frame and wrap by the space, a long name wraps inside its card.
 */
const occupancyCards = (width: number, columns: number) => ({
  beforeEach: ({ msw }: { msw: { use: (...handlers: ReturnType<typeof http.get>[]) => void } }) => {
    msw.use(http.get(apiUrl(ROOMS), () => HttpResponse.json(OCCUPANCY_STATES)))
  },
  play: async ({ canvas }: { canvas: Canvas }) => {
    await expect(window.innerWidth).toBe(width)
    const occupancy = await canvas.findByRole("region", { name: "Obsazenost po termínech" })
    const cards = await within(occupancy).findAllByRole("region", { name: /^Termín / })
    await expect(cards).toHaveLength(OCCUPANCY_STATES.terms.length)

    const open = await termCard(canvas, JULY!.label)
    await expect(freePlaces(open)).toHaveTextContent("21")
    await expect(open.getByText(/z kapacity/)).toHaveTextContent("4 potvrzení z kapacity 25")
    const long = await termCard(canvas, LONG!.label)
    await expect(long.getByText("Termín je plně obsazený")).toBeVisible()
    await expect(long.getByText(/Náhradníci/)).toHaveTextContent("Náhradníci mimo kapacitu: 3")
    await expect(
      (await termCard(canvas, WEEKEND!.label)).getByText("Termín nemá dostupná lůžka"),
    ).toBeVisible()
    await expect((await termCard(canvas, AUTUMN!.label)).getByText("Chybí 2 místa")).toBeVisible()

    // The cards share rows by the space they get, within the shared frame.
    const frame = occupancy.getBoundingClientRect()
    const rows = new Set(cards.map((card) => Math.round(card.getBoundingClientRect().top)))
    await expect(Math.ceil(cards.length / columns)).toBe(rows.size)
    for (const card of cards) {
      const box = card.getBoundingClientRect()
      await expect(box.left).toBeGreaterThanOrEqual(frame.left - 1)
      await expect(box.right).toBeLessThanOrEqual(frame.right + 1)
      await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth)
    }
    const refresh = within(occupancy).getByRole("button", { name: "Aktualizovat" })
    await expect(refresh).toBeVisible()
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
})

export const OccupancyAt1024: Story = { globals: AT_1024, ...occupancyCards(1024, 3) }
export const OccupancyAt1024Dark: Story = {
  globals: { ...AT_1024, theme: "dark" },
  ...occupancyCards(1024, 3),
}
export const OccupancyAt1440: Story = { globals: AT_1440, ...occupancyCards(1440, 4) }
export const OccupancyAt1440Dark: Story = {
  globals: { ...AT_1440, theme: "dark" },
  ...occupancyCards(1440, 4),
}
export const OccupancyAt1920: Story = { globals: AT_1920, ...occupancyCards(1920, 4) }
export const OccupancyAt1920Dark: Story = {
  globals: { ...AT_1920, theme: "dark" },
  ...occupancyCards(1920, 4),
}

/** A card's links open Rozdělení and Pokoje a kapacity for its own term. */
export const OccupancyLinks: Story = {
  globals: AT_1440,
  play: async ({ canvas }) => {
    const august = ROOMS_OVERVIEW.terms[1]!
    await userEvent.click(
      (await termCard(canvas, august.label)).getByRole("link", {
        name: `Pokoje a kapacity – ${august.label}`,
      }),
    )
    await expect(
      await canvas.findByRole("tab", { name: "Pokoje a kapacity" }, { timeout: 5000 }),
    ).toHaveAttribute("aria-selected", "true")
    await expect(
      await canvas.findByRole(
        "region",
        { name: "Souhrn kapacity vybraného termínu" },
        { timeout: 5000 },
      ),
    ).toBeVisible()
    const summary = within(
      canvas.getByRole("region", { name: "Souhrn kapacity vybraného termínu" }),
    )
    await expect(canvas.getByRole("tab", { name: august.label })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(summary.getByRole("article", { name: "Kapacita termínu" })).toHaveTextContent("17")

    await userEvent.click(await canvas.findByRole("tab", { name: "Obsazenost" }))
    await userEvent.click(
      (await termCard(canvas, august.label)).getByRole("link", {
        name: `Rozdělení – ${august.label}`,
      }),
    )
    await expect(
      await canvas.findByRole("tab", { name: "Rozdělení" }, { timeout: 5000 }),
    ).toHaveAttribute("aria-selected", "true")
    await expect(
      await canvas.findByRole("heading", { name: "Uložené rozdělení" }, { timeout: 5000 }),
    ).toBeVisible()
  },
}

/** 1440 px: the term's totals in one compact row above its rooms, the table full width; dark theme. */
export const RoomsAt1440Dark: Story = {
  globals: { ...AT_1440, theme: "dark" },
  args: { url: roomsUrl },
  play: async ({ canvas }) => {
    await expect(window.innerWidth).toBe(1440)
    const rooms = await canvas.findByRole("region", { name: /^Pokoje/ })
    const summary = within(rooms).getByRole("region", {
      name: "Souhrn kapacity vybraného termínu",
    })
    const stats = within(summary)
      .getAllByRole("definition")
      .map((value) => value.getBoundingClientRect().top)
    await expect(new Set(stats).size).toBe(1)
    const tableContainer = rooms.querySelector<HTMLElement>('[data-slot="table-container"]')!
    const table = tableContainer.querySelector<HTMLTableElement>('[data-slot="table"]')!
    const summaryBounds = summary.getBoundingClientRect()
    const tableContainerBounds = tableContainer.getBoundingClientRect()
    const tableBounds = table.getBoundingClientRect()
    await expect(summaryBounds.bottom).toBeLessThanOrEqual(tableContainerBounds.top)
    await expect(tableContainerBounds.left).toBeGreaterThanOrEqual(summaryBounds.left)
    await expect(tableContainerBounds.right).toBeLessThanOrEqual(summaryBounds.right)
    await expect(tableBounds.left).toBeGreaterThanOrEqual(tableContainerBounds.left)
    await expect(tableBounds.right).toBeLessThanOrEqual(tableContainerBounds.right)
    // At 1440 px, the designated table scroll container fits its table without clipping.
    await expect(tableContainer.scrollWidth).toBeLessThanOrEqual(tableContainer.clientWidth)
    const firstRoom = within(tableContainer).getByRole("row", { name: /Chatka 1/ })
    for (const action of [
      within(firstRoom).getByRole("button", { name: "Upravit pokoj Chatka 1" }),
      within(firstRoom).getByRole("button", { name: "Odstranit pokoj Chatka 1" }),
    ]) {
      await expect(action).toBeVisible()
      const bounds = action.getBoundingClientRect()
      await expect(bounds.left).toBeGreaterThanOrEqual(tableContainerBounds.left)
      await expect(bounds.right).toBeLessThanOrEqual(tableContainerBounds.right)
    }
    // The active term stays in its selector; the summary repeats only its dates.
    await expect(canvas.getByRole("tab", { name: JULY!.label })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(
      within(rooms).getByText(formatCalendarRange(JULY!.startDate, JULY!.endDate)),
    ).toBeVisible()
    await expect(within(rooms).queryByText(JULY!.label)).toBeNull()
    await expect(document.documentElement.classList.contains("dark")).toBe(true)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
}

/** The same accommodation rule form opens from the split proposal dialog. */
export const RoomSplitRules: Story = {
  args: { url: assignmentUrl },
  beforeEach: ({ msw }) => {
    msw.use(
      ...accommodationHandlers.attributeRules([], "gender"),
      ...accommodationHandlers.roomProposalPreferences(makeRoomProposalPreferences("ranked")),
    )
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await userEvent.click(await section.findByRole("button", { name: "Upravit pravidla" }))
    const dialogElement = await within(document.body).findByRole("dialog", {
      name: "Pravidla rozdělení",
    })
    await waitFor(() => expect(dialogElement).toBeVisible())
    const dialog = within(dialogElement)
    // The preferences render once they have loaded.
    const preferences = await dialog.findByRole("list", {}, { timeout: 5000 })
    preferences.style.width = "12rem"
    const wishRow = within(preferences).getAllByRole("listitem")[1]!
    const sourceBadge = within(wishRow).getByText("Z přihlášek")
    const title = wishRow.querySelector("p")!
    await expect(sourceBadge).toBeVisible()
    await expect(title.getBoundingClientRect().height).toBeGreaterThan(24)
    await expect(sourceBadge.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      title.getBoundingClientRect().bottom,
    )
    await expect(
      within(wishRow).getByRole("button", { name: "Přesunout Přání na spolubydlící" }),
    ).toBeVisible()
    await expect(
      within(wishRow).getByRole("button", { name: "Odebrat Přání na spolubydlící" }),
    ).toBeVisible()
    const handle = within(wishRow).getByRole("button", {
      name: "Přesunout Přání na spolubydlící",
    })
    handle.focus()
    await userEvent.tab()
    await expect(sourceBadge).toHaveFocus()
    await waitFor(async () => {
      const tooltip = within(document.body).getByRole("tooltip")
      await expect(tooltip).toHaveTextContent(
        "Spolubydlící si účastníci vybírají ve správě přihlášky.",
      )
      await expect(tooltip).toBeVisible()
      const bounds = tooltip.getBoundingClientRect()
      await expect(bounds.left).toBeGreaterThanOrEqual(0)
      await expect(bounds.right).toBeLessThanOrEqual(window.innerWidth)
      await expect(bounds.height).toBeLessThanOrEqual(48)
    })
    await userEvent.keyboard("{Escape}")
    await waitFor(() =>
      expect(within(document.body).queryByRole("tooltip")).not.toBeInTheDocument(),
    )
    await userEvent.hover(sourceBadge)
    await waitFor(() => expect(within(document.body).getByRole("tooltip")).toBeVisible())
    await userEvent.click(dialog.getByRole("heading", { name: "Pravidla rozdělení" }))
    await waitFor(() =>
      expect(within(document.body).queryByRole("tooltip")).not.toBeInTheDocument(),
    )
    await userEvent.pointer({ target: sourceBadge, keys: "[TouchA>]" })
    await userEvent.pointer({ target: sourceBadge, keys: "[/TouchA]" })
    await userEvent.click(sourceBadge)
    await waitFor(() => expect(within(document.body).getByRole("tooltip")).toBeVisible())
    await userEvent.click(dialog.getByRole("heading", { name: "Pravidla rozdělení" }))
    await waitFor(() =>
      expect(within(document.body).queryByRole("tooltip")).not.toBeInTheDocument(),
    )
    handle.focus()
    await userEvent.keyboard(" {ArrowUp} ")
    await expect(dialog.getByRole("status")).toHaveTextContent(
      "Přání na spolubydlící, pozice 1 z 2.",
    )
    const rules = dialog.getByRole("combobox", { name: "Pokoje dělit podle" })
    await expect(rules).toHaveTextContent("Pohlaví pro ubytování")
    await waitFor(() =>
      expect(
        dialog.getByText("Přednastavená otázka", { selector: '[data-variant="outline"]' }),
      ).toBeVisible(),
    )
    const save = dialog.getByRole("button", { name: "Uložit pravidlo" })
    await expect(save).toBeDisabled()
    const exceptions = dialog.getByRole("button", { name: /Komu určit pokoj ručně/ })
    await expect(exceptions).toHaveTextContent("Chybějící odpověď")
    await userEvent.click(exceptions)
    await expect(
      dialog.getByText("Účastníkům bez vyplněné odpovědi určíte pokoj vždy ručně."),
    ).toBeVisible()
    await userEvent.click(dialog.getByRole("checkbox", { name: "Žena" }))
    await userEvent.click(save)
    await waitFor(() =>
      expect(dialog.getByRole("button", { name: "Uložit pravidlo" })).toBeDisabled(),
    )
  },
}

/** The exhausted preference list links from the dialog to event questions. */
export const RoomSplitRulesManageQuestions: Story = {
  args: { url: assignmentUrl },
  beforeEach: ({ msw }) => {
    msw.use(
      ...accommodationHandlers.attributeRules([], null),
      ...accommodationHandlers.roomProposalPreferences(makeRoomProposalPreferences("ranked")),
    )
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await userEvent.click(await section.findByRole("button", { name: "Upravit pravidla" }))
    const dialog = within(
      await within(document.body).findByRole("dialog", { name: "Pravidla rozdělení" }),
    )
    await waitFor(async () => {
      await expect(
        dialog.getByText("Další preference můžete přidat z otázek v přihlášce."),
      ).toBeVisible()
    })
    await dialog.findByRole("link", { name: "Spravovat otázky" })
    await userEvent.click(dialog.getByRole("link", { name: "Spravovat otázky" }))
    await expect(canvas.getByRole("tab", { name: "Přihláška" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(canvas.getByRole("heading", { name: "Otázky v přihlášce" })).toHaveAttribute(
      "id",
      "registration-questions-heading",
    )
  },
}

export const RoomSplitRulesDark: Story = {
  ...RoomSplitRules,
  globals: { theme: "dark" },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await userEvent.click(await section.findByRole("button", { name: "Upravit pravidla" }))
    const dialogElement = await within(document.body).findByRole("dialog", {
      name: "Pravidla rozdělení",
    })
    await waitFor(() => expect(dialogElement).toBeVisible())
    const dialog = within(dialogElement)
    const sourceBadge = await dialog.findByText("Z přihlášek")
    await waitFor(() => expect(sourceBadge).toBeVisible())
    await userEvent.hover(sourceBadge)
    await waitFor(async () => {
      const tooltip = within(document.body).getByRole("tooltip")
      await expect(tooltip).toHaveTextContent(
        "Spolubydlící si účastníci vybírají ve správě přihlášky.",
      )
      await expect(tooltip).toBeVisible()
    })
  },
}

export const NoRooms: Story = {
  args: { url: roomsUrl },
  beforeEach: ({ msw }) => {
    msw.use(...overview([]))
  },
  play: () => showsText("Zatím žádné pokoje"),
}

export const AddRoomDialog: Story = {
  args: { url: roomsUrl },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Přidat pokoj", "Nový pokoj")
    await expect(within(dialog).getByLabelText("Označení")).toBeVisible()
  },
}

/** The first room can be added from the always-visible page action. */
export const FirstRoom: Story = {
  args: { url: roomsUrl },
  beforeEach: ({ msw }) => {
    const empty = { ...ROOMS_OVERVIEW, rooms: [] }
    msw.use(http.get(apiUrl(ROOMS), () => HttpResponse.json(empty)))
  },
  play: async ({ canvas }) => {
    const add = await canvas.findByRole("button", { name: "Přidat pokoj" })
    await expect(add).toBeVisible()
    await openDialog(canvas, "Přidat pokoj", "Nový pokoj")
  },
}

export const RoomSaveFailed: Story = {
  args: { url: roomsUrl },
  beforeEach: ({ msw }) => {
    msw.use(...failOn("put", `${ROOMS}/:roomId`))
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Upravit pokoj Chatka 1")
    await userEvent.click(within(dialog).getByRole("button", { name: "Uložit" }))
    await showsText("Pokoj se nepodařilo uložit. Zkuste to prosím znovu.")
  },
}

/** Fewer beds than confirmed participants: refused, with the terms affected. */
/** The beds add up, but the confirmed participants cannot be split into the rooms (#560). */
export const IncompatibleRooms: Story = {
  args: { url: roomsUrl },
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("put", `${ROOMS}/:roomId`, 409, {
        code: "incompatible_rooms",
        conflicts: [
          {
            termId: JULY!.id,
            termLabel: JULY!.label,
            proposedCapacity: 23,
            confirmedParticipants: 23,
            reason: "incompatible_rooms",
          },
        ],
      }),
    )
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Upravit pokoj Chatka 1")
    await userEvent.click(within(dialog).getByRole("button", { name: "Uložit" }))
    await showsText("Změnu nelze uložit")
    await showsText(
      `Potvrzení účastníci by se po změně do pokojů nevešli: ${JULY!.label} (podle pravidel ubytování je nelze rozdělit do pokojů)`,
    )
    // The dialog stays open with the values entered.
    await expect(within(dialog).getByRole("button", { name: "Uložit" })).toBeVisible()
  },
}

export const BelowConfirmed: Story = {
  args: { url: roomsUrl },
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("put", `${ROOMS}/:roomId`, 409, {
        code: "capacity_below_confirmed",
        conflicts: [
          {
            termId: JULY!.id,
            termLabel: JULY!.label,
            proposedCapacity: 22,
            confirmedParticipants: 23,
          },
        ],
      }),
    )
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Upravit pokoj Chatka 1")
    await userEvent.click(within(dialog).getByRole("button", { name: "Uložit" }))
    await showsText("Změnu nelze uložit")
  },
}

export const DeleteRoomDialog: Story = {
  args: { url: roomsUrl },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Odstranit pokoj Chatka 1")
    await expect(within(dialog).getByRole("button", { name: "Odstranit" })).toBeVisible()
  },
}

export const DeleteRoomFailed: Story = {
  args: { url: roomsUrl },
  beforeEach: ({ msw }) => {
    msw.use(...failOn("delete", `${ROOMS}/:roomId`))
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Odstranit pokoj Chatka 1")
    await userEvent.click(within(dialog).getByRole("button", { name: "Odstranit" }))
    await showsText("Pokoj se nepodařilo odstranit. Zkuste to prosím znovu.")
  },
}

/** A refresh failed: the last occupancy stays, with its time. */
export const RefreshFailed: Story = {
  args: { url: eventUrl("/rooms?tab=occupancy") },
  beforeEach: ({ msw }) => {
    msw.use(...failsOnRefresh("get", ROOMS, ROOMS_OVERVIEW))
  },
  play: async ({ canvas }) => {
    await refresh(canvas)
    await showsText("Aktualizace se nezdařila")
  },
}

/** No term yet: rooms have nowhere to be available, occupancy has nothing to show. */
export const NoTerms: Story = {
  args: { url: roomsUrl },
  beforeEach: ({ msw }) => {
    msw.use(
      ...eventHandlers.detail({ ...OPEN_EVENT, terms: [] }),
      http.get(apiUrl(ROOMS), () => HttpResponse.json({ rooms: [], terms: [] })),
    )
  },
  play: async ({ canvas }) => {
    await showsText("Akce zatím nemá žádné termíny")
    await expect(await canvas.findByRole("link", { name: "Přidat termín" })).toBeVisible()
  },
}

// ─── Návrh pokojů (#385) ────────────────────────────────────────────────────

const PROPOSAL =
  "/organizations/:organizationId/events/:eventId/accommodation/terms/:termId/room-proposal"

/** The room proposal of the selected term in one fixture state. */
const proposalStory = (
  preset: ProposalPreset,
  text: string | RegExp,
  overrides: Partial<TermRoomProposalData> = {},
): Story => ({
  args: { url: splitUrl },
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termRoomProposal(makeTermRoomProposal(preset, overrides)))
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await section.findByText(text)).toBeVisible()
  },
})

/** The saved-placements view keeps only a summary; the full proposal opens and returns. */
export const ProposalSummary: Story = {
  args: { url: assignmentUrl },
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termRoomProposal(makeTermRoomProposal("withSaved")))
  },
  play: async ({ canvas, userEvent: user }) => {
    const summary = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await summary.findByText("Návrh připraven")).toBeVisible()
    await expect(await summary.findByRole("button", { name: "Zobrazit návrh" })).toBeVisible()
    await expect(summary.getByRole("button", { name: "Upravit pravidla" })).toHaveAttribute(
      "data-variant",
      "disclosure",
    )
    await expect(await canvas.findByRole("region", { name: "Uložené rozdělení" })).toBeVisible()
    await user.click(summary.getByRole("button", { name: "Zobrazit návrh" }))
    await expect(
      await canvas.findByRole("button", { name: "Zpět na uložené rozdělení" }),
    ).toBeVisible()
    await expect(
      canvas.queryByRole("region", { name: "Uložené rozdělení" }),
    ).not.toBeInTheDocument()
    await expect(await canvas.findByRole("button", { name: "Použít návrh" })).toBeVisible()
    await user.click(canvas.getByRole("button", { name: "Zpět na uložené rozdělení" }))
    await expect(
      canvas.queryByRole("button", { name: "Zpět na uložené rozdělení" }),
    ).not.toBeInTheDocument()
    await expect(await canvas.findByRole("region", { name: "Uložené rozdělení" })).toBeVisible()
  },
}

/** A current proposal: rooms with their people, one person without a room (H). */
export const Proposal: Story = {
  args: { url: splitUrl },
  play: async ({ canvas, userEvent: user }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await section.findByText("Návrh připraven")).toBeVisible()
    await expect(section.getByText("7 ubytovaných osob")).toBeVisible()
    await expect(section.getByText("1 osoba bez pokoje")).toBeVisible()
    await expect(section.getByText("3 obsazené pokoje")).toBeVisible()
    await expect(section.getByText("0 přistýlek")).toBeVisible()
    const room = within(await section.findByRole("region", { name: "Pokoj Chata Javor" }))
    await expect(room.getByText("Tereza Nováková")).toBeVisible()
    await expect(room.getAllByText("Nové umístění")).toHaveLength(3)
    const unplaced = within(await section.findByRole("region", { name: "Bez pokoje v návrhu" }))
    await expect(unplaced.getByText("Tomáš Král")).toBeVisible()
    await expect(unplaced.getByText(/Volné lůžko je jen v pokoji/)).toBeVisible()
    await expect(section.queryByRole("table")).not.toBeInTheDocument()
    await expect(section.getByRole("button", { name: "Použít návrh" })).toHaveAttribute(
      "data-variant",
      "default",
    )
    await expect(section.getByRole("button", { name: "Navrhnout pokoje" })).toHaveAttribute(
      "data-variant",
      "outline",
    )
    // Reason H names the event's hard attribute.
    await expect(await section.findByText(/hodnotou „Pohlaví“/)).toBeVisible()
    // One set of term tabs for the proposal, the placements and the wishes;
    // the term is in the URL, and switching it stays on Ubytování.
    const tabs = within(canvas.getByRole("tablist", { name: "Termín" }))
    await expect(section.queryByRole("tablist")).not.toBeInTheDocument()
    const [first, second] = tabs.getAllByRole("tab")
    await expect(first).toHaveAttribute("aria-selected", "true")
    await user.click(second!)
    await expect(second).toHaveAttribute("aria-selected", "true")
  },
}

/**
 * In Free only the proposal is locked: the saved placements stay to manage
 * by hand, and the lock leads to Tarif a platby with the way back here.
 */
export const ProposalFree: Story = {
  args: { url: assignmentUrl },
  beforeEach: ({ msw }) => {
    msw.use(...planHandlers.event(FREE_PLAN))
  },
  play: async ({ canvas }) => {
    await showsText("Návrhy pokojů jsou součástí Premium")
    await expect(await canvas.findByRole("region", { name: "Uložené rozdělení" })).toBeVisible()
    await expect(canvas.queryByRole("region", { name: "Návrh pokojů" })).not.toBeInTheDocument()
    const dialog = await openDialog(canvas, "Odemknout Premium")
    await expect(within(dialog).getByRole("link", { name: "Vybrat tarif" })).toHaveAttribute(
      "href",
      expect.stringContaining("section=rooms"),
    )
  },
}

/** Applied, nothing changed since: the saved rooms are the proposal's; nothing left to apply. */
export const ProposalApplied: Story = {
  args: { url: splitUrl },
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termRoomProposal(makeTermRoomProposal("applied")))
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await section.findByText("Použitý návrh")).toBeVisible()
    await expect(section.getByText("Návrh je použitý")).toBeVisible()
    await expect(section.getByText(/Uložené rozdělení odpovídá tomuto návrhu/)).toBeVisible()
    await expect(section.queryByText("Nové umístění")).not.toBeInTheDocument()
    await expect(section.queryByRole("button", { name: "Použít návrh" })).not.toBeInTheDocument()
  },
}

/** Against saved placements: a move, a locked placement, a lost room and a lock conflict. */
export const ProposalWithSavedPlacements = proposalStory("withSaved", "Z Chata Dub")

/** U2–U7 ran out of time: the valid layout is shown with a warning. */
export const ProposalPartial = proposalStory("incomplete", "Rozdělení nemusí být nejlepší možné")

/** A layout change after the proposal. */
export const ProposalStale: Story = {
  args: { url: assignmentUrl },
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termRoomProposal(makeTermRoomProposal("stale")))
  },
  play: async ({ canvas, userEvent: user }) => {
    const summary = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await summary.findByText("Neaktuální návrh")).toBeVisible()
    await expect(summary.getByRole("button", { name: "Vytvořit nový návrh" })).toHaveAttribute(
      "data-variant",
      "default",
    )
    await expect(summary.getByRole("button", { name: "Zobrazit starý návrh" })).toBeVisible()
    await user.click(summary.getByRole("button", { name: "Zobrazit starý návrh" }))
    const proposal = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await proposal.findByText("Podklady se od návrhu změnily")).toBeVisible()
    await expect(proposal.getByRole("button", { name: "Vytvořit nový návrh" })).toBeVisible()
    await expect(proposal.queryByText("Nové umístění")).not.toBeInTheDocument()
    await expect(proposal.queryByRole("button", { name: "Použít návrh" })).not.toBeInTheDocument()
  },
}

/** Automatic mode: a stale proposal is replaced on its own. */
export const ProposalStaleAutomatic = proposalStory("stale", /Nový návrh vznikne automaticky/, {
  mode: "automatic",
})

/** A proposal runs; the last one stays shown. */
export const ProposalRunning: Story = {
  args: { url: splitUrl },
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termRoomProposal(makeTermRoomProposal("running")))
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await section.findByRole("button", { name: "Navrhuje se…" })).toBeDisabled()
    await expect(section.getByText("Chata Javor")).toBeVisible()
  },
}

/** The first proposal of the term runs: nothing below yet. */
export const ProposalRunningFirst: Story = {
  args: { url: splitUrl },
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termRoomProposal(makeTermRoomProposal("runningFirst")))
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await section.findByRole("button", { name: "Navrhuje se…" })).toBeDisabled()
  },
}

/** An automatic proposal runs after a layout change. */
export const ProposalRunningAutomatic = proposalStory("running", "Navrhuje se…", {
  mode: "automatic",
})

/** The term was never proposed; "Navrhnout pokoje" starts one. */
export const NoProposal: Story = {
  args: { url: splitUrl },
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termRoomProposal(makeTermRoomProposal("none")))
  },
  play: async ({ canvas, userEvent: user }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(
      await section.findByText("Vytvořte návrh tlačítkem Navrhnout pokoje."),
    ).toBeVisible()
    const propose = section.getByRole("button", { name: "Navrhnout pokoje" })
    await expect(propose).toHaveAttribute("data-variant", "default")
    await user.click(propose)
    await expect(await section.findByRole("button", { name: "Navrhuje se…" })).toBeDisabled()
  },
}

/** A queued manual solve finishes, confirms once, and opens its new result. */
export const ProposeRoomsOpensResult: Story = {
  args: { url: assignmentUrl },
  beforeEach: ({ msw }) => {
    let isQueued = false
    let polls = 0
    msw.use(
      http.get(apiUrl(PROPOSAL), () => {
        if (!isQueued) return HttpResponse.json(makeTermRoomProposal("none"))
        polls += 1
        return HttpResponse.json(
          polls < 2 ? makeTermRoomProposal("runningFirst") : makeTermRoomProposal("withSaved"),
        )
      }),
      http.post(apiUrl(PROPOSAL), () => {
        isQueued = true
        return HttpResponse.json(makeTermRoomProposal("runningFirst"), { status: 202 })
      }),
    )
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await section.findByText("Návrh zatím nevznikl.")).toBeVisible()
    await expect(section.queryByText("Bez návrhu", { exact: true })).not.toBeInTheDocument()
    await userEvent.click(await section.findByRole("button", { name: "Navrhnout pokoje" }))
    await expect(await section.findByRole("button", { name: "Navrhuje se…" })).toBeDisabled()
    await expect(
      await canvas.findByRole("button", { name: "Zpět na uložené rozdělení" }, { timeout: 7000 }),
    ).toBeVisible()
    await expect(await canvas.findByRole("button", { name: "Použít návrh" })).toBeVisible()
    await showsText("Nový návrh byl vypočítán")
    await expect(
      await within(document.body).findAllByText("Nový návrh byl vypočítán"),
    ).toHaveLength(1)
    toast.dismiss()
  },
}

/** A queued solve that fails keeps the organizer on the summary with its failure state. */
export const ProposeRoomsCalculationFailed: Story = {
  args: { url: assignmentUrl },
  beforeEach: ({ msw }) => {
    let isQueued = false
    msw.use(
      http.get(apiUrl(PROPOSAL), () =>
        HttpResponse.json(isQueued ? makeTermRoomProposal("failed") : makeTermRoomProposal("none")),
      ),
      http.post(apiUrl(PROPOSAL), () => {
        isQueued = true
        return HttpResponse.json(makeTermRoomProposal("runningFirst"), { status: 202 })
      }),
    )
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await userEvent.click(await section.findByRole("button", { name: "Navrhnout pokoje" }))
    await expect(await section.findByText("Návrh selhal", {}, { timeout: 7000 })).toBeVisible()
    await expect(
      section.queryByRole("button", { name: "Zpět na uložené rozdělení" }),
    ).not.toBeInTheDocument()
    await expect(
      within(document.body).queryByText("Nový návrh byl vypočítán"),
    ).not.toBeInTheDocument()
  },
}

/** Switching terms while the solve waits never opens the result over the new term. */
export const ProposeRoomsTermChanged: Story = {
  args: { url: assignmentUrl },
  beforeEach: ({ msw }) => {
    let isQueued = false
    msw.use(
      http.get(apiUrl(PROPOSAL), () =>
        HttpResponse.json(
          isQueued ? makeTermRoomProposal("runningFirst") : makeTermRoomProposal("none"),
        ),
      ),
      http.post(apiUrl(PROPOSAL), () => {
        isQueued = true
        return HttpResponse.json(makeTermRoomProposal("runningFirst"), { status: 202 })
      }),
    )
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await userEvent.click(await section.findByRole("button", { name: "Navrhnout pokoje" }))
    const tabs = within(await canvas.findByRole("tablist", { name: "Termín" }))
    const [, second] = tabs.getAllByRole("tab")
    await userEvent.click(second!)
    await expect(second).toHaveAttribute("aria-selected", "true")
    await expect(
      section.queryByRole("button", { name: "Zpět na uložené rozdělení" }),
    ).not.toBeInTheDocument()
    await expect(
      within(document.body).queryByText("Nový návrh byl vypočítán"),
    ).not.toBeInTheDocument()
  },
}

/** The term was never proposed, automatic mode. */
export const NoProposalAutomatic = proposalStory(
  "none",
  /Návrh vznikne automaticky po změně podkladů/,
  { mode: "automatic" },
)

/** No confirmed participant in the term. */
export const ProposalNoConfirmed = proposalStory("empty", "V termínu nejsou potvrzení účastníci")

/** No room is available in the term: everyone has the reason N. */
export const ProposalNoRooms: Story = {
  args: { url: splitUrl },
  beforeEach: ({ msw }) => {
    msw.use(...accommodationHandlers.termRoomProposal(makeTermRoomProposal("noRooms")))
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await section.findByText("Termín nemá dostupný pokoj")).toBeVisible()
    const unplaced = within(await section.findByRole("region", { name: "Bez pokoje v návrhu" }))
    await expect(unplaced.getByText("Tomáš Král")).toBeVisible()
    await expect(unplaced.getAllByText("Termín nemá dostupný pokoj.")).toHaveLength(8)
  },
}

/** The proposal failed: a retry, and the last finished proposal below. */
export const ProposalFailed = proposalStory("failed", "Níže je poslední dokončený návrh.")

/** It failed after a layout change: the last finished proposal is out of date. */
export const ProposalFailedAfterChange = proposalStory(
  "failedStale",
  "Níže je poslední dokončený návrh; podklady se od něj změnily.",
)

/** U1 did not finish in time: nothing usable, a retry. */
export const ProposalTimeout = proposalStory("timeout", /Návrh pokojů nedoběhl v časovém limitu/)

/** A locked room left as it is (O5): more locked people than beds. */
export const ProposalLockedRoomWarning: Story = (() => {
  const data = makeTermRoomProposal("withSaved")
  const proposal = data.proposal!
  const layout = proposal.layout!
  const warned = {
    ...proposal,
    layout: {
      ...layout,
      rooms: layout.rooms.map((room, index) =>
        index === 2 ? { ...room, warning: "overCapacity" as const } : room,
      ),
    },
  }
  return proposalStory(
    "withSaved",
    "Zamčených osob je víc než lůžek. Návrh pokoj ponechá a nikoho nepřidá.",
    { proposal: warned, lastSolved: warned },
  )
})()

/** "Navrhnout pokoje" could not start; the shown proposal stays. */
export const ProposeFailed: Story = {
  args: { url: splitUrl },
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", PROPOSAL))
  },
  play: async ({ canvas, userEvent: user }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await user.click(await section.findByRole("button", { name: "Navrhnout pokoje" }))
    await showsText("Návrh pokojů se nepodařilo spustit")
    await expect(section.getByText("Návrh připraven")).toBeVisible()
  },
}

export const ProposalLoading: Story = {
  args: { url: splitUrl },
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", PROPOSAL))
  },
  play: async ({ canvas }) => {
    const section = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(
      await section.findByRole("status", { name: "Načítání návrhu pokojů" }),
    ).toBeVisible()
  },
}

export const ProposalLoadFailed: Story = {
  args: { url: splitUrl },
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", PROPOSAL))
  },
  play: () => showsText("Návrh pokojů se nepodařilo načíst"),
}
