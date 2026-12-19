import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { delay, http, HttpResponse } from "msw"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { apiUrl, failOn, neverAnswer } from "@/screens/msw"
import {
  AT_1024,
  AT_1440,
  AT_1920,
  eventUrl,
  organizerBackend,
  screenMeta,
} from "@/screens/screenMeta"
import { openRowMenu, showsText } from "@/screens/steps"

import { placementHandlers, PLACEMENTS } from "@/features/accommodation/fixtures/placementHandlers"
import {
  CROWDED_STORE,
  LONG_CONTENT_STORE,
  NOT_SPLIT_STORE,
  TURNED_MIXED_STORE,
  UNAVAILABLE_ROOM_STORE,
  WITHOUT_PEOPLE_STORE,
  WITHOUT_PLACEMENTS_STORE,
  WITHOUT_ROOMS_STORE,
  WITHOUT_VALUE_STORE,
  type PlacementStore,
} from "@/features/accommodation/fixtures/placements"
import {
  PUBLICATION,
  publicationHandlers,
  PUBLISHED_AT,
  type PublicationStore,
} from "@/features/accommodation/fixtures/publication"
import { OPEN_EVENT } from "@/features/events/fixtures/events"

// Správa akce → Ubytování → Rozdělení do pokojů (F14-2): manual room
// placements of the selected term. MSW answers with the backend's rules
// (#337) and keeps every save in memory.

const meta = {
  title: "Screens/Event/Room Assignment",
  ...screenMeta,
  args: { url: eventUrl("/rooms?tab=split&view=assignment") },
  beforeEach: ({ msw, parameters }) => {
    msw.use(
      ...placementHandlers(parameters.placements as PlacementStore | undefined),
      ...publicationHandlers(parameters.publication as PublicationStore | undefined),
      ...organizerBackend(),
    )
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

type Canvas = StoryContext["canvas"]

/** The section, so room labels elsewhere on the page don't match. */
const section = async (canvas: Canvas) => {
  const heading = await canvas.findByRole(
    "heading",
    { name: "Uložené rozdělení" },
    { timeout: 5000 },
  )
  const element = heading.closest<HTMLElement>("section")
  if (!element) throw new Error("No section Uložené rozdělení")
  return within(element)
}

/** A room row, or the drop target for "Bez pokoje". */
const zone = async (canvas: Canvas, name: string | RegExp) => {
  const board = await section(canvas)
  const regionName =
    typeof name === "string" && !name.startsWith("Bez pokoje") ? `Pokoj ${name}` : name
  return board.findByRole("region", { name: regionName })
}

const zoneOf = async (canvas: Canvas, name: string | RegExp) => {
  const element = await zone(canvas, name)
  const region = within(element)
  const trigger = element.querySelector<HTMLButtonElement>('[data-slot="collapsible-trigger"]')
  if (trigger?.getAttribute("aria-expanded") === "false") await userEvent.click(trigger)
  return region
}

const roomHeader = async (canvas: Canvas, name: string | RegExp) =>
  within(await zone(canvas, name)).getByRole("button")

/** Unfolds a long "Bez pokoje" list. */
const showAllUnplaced = async (canvas: Canvas) => {
  const unplaced = within(await zone(canvas, /^Bez pokoje/))
  const toggle = unplaced.queryByRole("button", { name: /^Zobrazit všechny/ })
  if (toggle) await userEvent.click(toggle)
}

const revealPerson = async (canvas: Canvas, person: string) => {
  const board = await section(canvas)
  if (board.queryByText(person)?.checkVisibility()) return
  await showAllUnplaced(canvas)
  if (board.queryByText(person)?.checkVisibility()) return
  for (const roomName of ["Chatka 1", "Chatka 2", "Chatka 3", "Srub u lesa"]) {
    const element = await zone(canvas, roomName)
    const room = within(element)
    const trigger = element.querySelector<HTMLButtonElement>('[data-slot="collapsible-trigger"]')
    if (trigger?.getAttribute("aria-expanded") === "false") await userEvent.click(trigger)
    if (room.queryByText(person)?.checkVisibility()) return
  }
}

/** No move is being saved: the board takes the next one. */
const settled = async (canvas: Canvas) => {
  const board = await section(canvas)
  await waitFor(() => expect(board.queryByText("Ukládá se…")).not.toBeInTheDocument())
}

/** Drags the participant onto the room's card, as the browser does. */
const drag = async (canvas: Canvas, person: string, target: string | RegExp) => {
  await settled(canvas)
  await revealPerson(canvas, person)
  const item = (await (await section(canvas)).findByText(person)).closest("li")
  if (!item) throw new Error(`No item for ${person}`)
  const card = await zone(canvas, target)
  // One DataTransfer for the whole drag, as in a browser; Testing Library's
  // fireEvent would give each event a fresh, empty one.
  const dataTransfer = new DataTransfer()
  const fire = (target: Element, type: string) =>
    target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }))
  fire(item, "dragstart")
  fire(card, "dragover")
  fire(card, "drop")
  fire(item, "dragend")
}

/** Opens the participant's menu and picks the items in order (a submenu, then its item). */
const pick = async (canvas: Canvas, person: string, ...items: (string | RegExp)[]) => {
  await settled(canvas)
  await revealPerson(canvas, person)
  await openRowMenu(canvas, person)
  const body = within(document.body)
  for (const item of items) {
    await userEvent.click(await body.findByRole("menuitem", { name: item }))
  }
}

const openPersonMenu = async (canvas: Canvas, person: string) => {
  await revealPerson(canvas, person)
  return openRowMenu(canvas, person)
}

const findDialog = async (room: string) => {
  const dialog = await within(document.body).findByRole("dialog", {
    name: `Umístit do pokoje ${room}`,
  })
  await waitFor(() => expect(dialog).toBeVisible())
  return within(dialog)
}

/** Room occupancy, people without a room, and a locked mixed room. */
export const Placements: Story = {
  globals: { viewport: { value: "organizer1024", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(window.innerWidth).toBe(1024)
    const proposal = within(await canvas.findByRole("region", { name: "Návrh pokojů" }))
    await expect(await proposal.findByText("Rozdělení podle pohlaví")).toBeVisible()
    const chatka1 = await zoneOf(canvas, "Chatka 1")
    await expect(await chatka1.findByText("4 / 5")).toBeVisible()
    await expect(chatka1.queryByText("1 volné místo")).not.toBeInTheDocument()
    await expect((await zoneOf(canvas, "Chatka 3")).getByText("Volný")).toBeVisible()
    const srub = await zoneOf(canvas, "Srub u lesa")
    await expect(srub.getAllByLabelText("Zamčené umístění")).toHaveLength(2)
    // The partners' mixed room is a confirmed exception, not a new problem.
    await expect(srub.getByText("Smíšený, výjimka")).toBeVisible()
    await expect(chatka1.queryByText(/^Smíšený/)).not.toBeInTheDocument()
    await expect(
      (await zoneOf(canvas, "Bez pokoje (2)")).getByText("Matěj Procházka"),
    ).toBeVisible()
  },
}

/** Beside each other on a wide desktop: the unplaced participants and the rooms. */
const besideTheRooms = async (canvas: Canvas) => {
  const unplaced = await zone(canvas, /^Bez pokoje/)
  const rooms = [
    await zone(canvas, "Chatka 1"),
    await zone(canvas, "Chatka 2"),
    await zone(canvas, "Chatka 3"),
  ].map((room) => room.getBoundingClientRect())
  const left = unplaced.getBoundingClientRect()
  await expect(left.right).toBeLessThanOrEqual(rooms[0]!.left)
  await expect(rooms[0]!.top).toBeLessThan(left.bottom)
  return rooms
}

/** 1440 px: the unplaced participants beside two columns of rooms; long names wrap. */
export const PlacementsAt1440: Story = {
  globals: AT_1440,
  parameters: { placements: LONG_CONTENT_STORE },
  play: async ({ canvas }) => {
    await expect(window.innerWidth).toBe(1440)
    const [first, second, third] = await besideTheRooms(canvas)
    await expect(second!.top).toBe(first!.top)
    await expect(third!.top).toBeGreaterThan(first!.top)
    const unplaced = within(await zone(canvas, /^Bez pokoje/))
    await expect(unplaced.getByText("Maximilián Kristián Procházka-Dvořáček")).toBeVisible()
    await expect(
      unplaced.getByRole("button", { name: "Akce: Maximilián Kristián Procházka-Dvořáček" }),
    ).toBeVisible()
    const srub = await zone(canvas, /Srub u lesa – horní patro/)
    await expect(srub.scrollWidth).toBeLessThanOrEqual(srub.clientWidth)
    const chatka1Header = await roomHeader(canvas, "Chatka 1")
    const chatka2Header = await roomHeader(canvas, "Chatka 2")
    await expect(chatka1Header.getBoundingClientRect().height).toBe(
      chatka2Header.getBoundingClientRect().height,
    )
    const chatka1Occupancy = chatka1Header.querySelector<HTMLElement>("[data-room-occupancy]")
    const chatka2Occupancy = chatka2Header.querySelector<HTMLElement>("[data-room-occupancy]")
    if (!chatka1Occupancy || !chatka2Occupancy) throw new Error("Room occupancy is missing")
    const firstOccupancyInset =
      chatka1Header.getBoundingClientRect().right - chatka1Occupancy.getBoundingClientRect().right
    const secondOccupancyInset =
      chatka2Header.getBoundingClientRect().right - chatka2Occupancy.getBoundingClientRect().right
    await expect(firstOccupancyInset).toBeCloseTo(secondOccupancyInset, 1)
    const longHeader = await roomHeader(canvas, /Srub u lesa – horní patro/)
    const longTitle = longHeader.querySelector<HTMLElement>("[data-room-title]")
    const longOccupancy = longHeader.querySelector<HTMLElement>("[data-room-occupancy]")
    if (!longTitle || !longOccupancy) throw new Error("Long room header is incomplete")
    await expect(longTitle.getBoundingClientRect().right).toBeLessThanOrEqual(
      longOccupancy.getBoundingClientRect().left,
    )
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
}

/** 1920 px: three columns of rooms, the dark theme. */
export const PlacementsAt1920Dark: Story = {
  globals: { ...AT_1920, theme: "dark" },
  parameters: { placements: LONG_CONTENT_STORE },
  play: async ({ canvas }) => {
    await expect(window.innerWidth).toBe(1920)
    const [first, second, third] = await besideTheRooms(canvas)
    await expect(second!.top).toBe(first!.top)
    await expect(third!.top).toBe(first!.top)
    await expect(document.documentElement).toHaveClass("dark")
  },
}

/** The scrolling list of "Bez pokoje" beside the rooms. */
const unplacedList = async (canvas: Canvas) => {
  const element = await zone(canvas, /^Bez pokoje/)
  const list = element.querySelector<HTMLElement>("[data-drop-zone-list]")
  if (!list) throw new Error("No list in Bez pokoje")
  return { element, list, items: () => within(list).getAllByRole("listitem") }
}

/** Picks a room from a participant's menu with the keyboard only. */
const moveWithKeyboard = async (canvas: Canvas, person: string, room: string) => {
  await settled(canvas)
  const trigger = await (await section(canvas)).findByRole("button", { name: `Akce: ${person}` })
  trigger.focus()
  await userEvent.keyboard("{Enter}")
  await within(document.body).findByRole("menu")
  await userEvent.keyboard("{ArrowDown}")
  await expect(document.activeElement).toHaveTextContent(/do pokoje$/)
  await userEvent.keyboard("{ArrowRight}")
  const target = await within(document.body).findByRole("menuitem", {
    name: new RegExp(`^${room} `),
  })
  for (let step = 0; step < 20 && document.activeElement !== target; step++) {
    await userEvent.keyboard("{ArrowDown}")
  }
  await expect(target).toHaveFocus()
  await userEvent.keyboard("{Enter}")
}

/**
 * Work on a big term: open rooms, a page scrolled to its last room, the long
 * "Bez pokoje" list scrolled to both ends, then moves to a distant room, between
 * rooms, back, and with the keyboard.
 */
const workOnCrowdedBoard =
  (width: number) =>
  async ({ canvas }: { canvas: Canvas }) => {
    await expect(window.innerWidth).toBe(width)
    const board = await section(canvas)
    await expect(await board.findByRole("heading", { name: "Bez pokoje (30)" })).toBeVisible()
    for (const name of ["Pokoj 01", "Pokoj 02", "Pokoj 05", "Pokoj 08", "Pokoj 11", "Pokoj 12"]) {
      await zoneOf(canvas, name)
    }
    const bar = document.querySelector('[data-slot="organizer-bar"]')!
    await showAllUnplaced(canvas)
    const unplaced = await unplacedList(canvas)
    await expect(unplaced.items()).toHaveLength(30)

    // Scrolled to the end of the board, "Bez pokoje" stays whole between the bar and the bottom.
    unplaced.element.closest("[data-unplaced-panel]")!.parentElement!.scrollIntoView({
      block: "end",
      behavior: "instant",
    })
    try {
      await waitFor(() => expect(window.scrollY).toBeGreaterThan(0))
      const barBottom = bar.getBoundingClientRect().bottom
      const card = unplaced.element.getBoundingClientRect()
      await expect(card.top).toBeGreaterThanOrEqual(barBottom)
      await expect(card.bottom).toBeLessThanOrEqual(window.innerHeight)
      await expect(unplaced.list.scrollHeight).toBeGreaterThan(unplaced.list.clientHeight)

      // Neither end of the list is out of reach.
      const shown = () => unplaced.list.getBoundingClientRect()
      unplaced.list.scrollTop = 0
      const first = unplaced.items()[0]!.getBoundingClientRect()
      await expect(first.top).toBeGreaterThanOrEqual(Math.max(barBottom, shown().top))
      unplaced.list.scrollTop = unplaced.list.scrollHeight
      const last = unplaced.items().at(-1)!.getBoundingClientRect()
      await expect(last.bottom).toBeLessThanOrEqual(Math.min(window.innerHeight, shown().bottom))
      // Folding back stays at hand below the scrolling list.
      const fold = within(unplaced.element).getByRole("button", { name: "Zobrazit méně" })
      await expect(fold.getBoundingClientRect().top).toBeGreaterThanOrEqual(shown().bottom)
      await expect(fold.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)

      // The drop outline goes round the whole card: nothing around it clips.
      const dataTransfer = new DataTransfer()
      dataTransfer.setData("text/plain", "participant")
      unplaced.element.dispatchEvent(
        new DragEvent("dragover", {
          bubbles: true,
          cancelable: true,
          dataTransfer,
        }),
      )
      await waitFor(() => expect(getComputedStyle(unplaced.element).outlineStyle).toBe("solid"))
      for (let parent = unplaced.element.parentElement; parent; parent = parent.parentElement) {
        await expect(getComputedStyle(parent).overflowY).toBe("visible")
        if (
          parent === board.getByRole("heading", { name: "Uložené rozdělení" }).closest("section")
        ) {
          break
        }
      }
      unplaced.element.dispatchEvent(new DragEvent("dragleave", { bubbles: true }))
    } finally {
      window.scrollTo({ top: 0, behavior: "instant" })
    }

    // From the panel to the most distant room, on to another one and back.
    const mover = within(unplaced.list).getAllByRole("listitem")[0]!.textContent.trim()
    await drag(canvas, mover, "Pokoj 12")
    await expect(await (await zoneOf(canvas, "Pokoj 12")).findByText(mover)).toBeVisible()
    await expect(await board.findByRole("heading", { name: "Bez pokoje (29)" })).toBeVisible()
    await drag(canvas, mover, "Pokoj 01")
    const first = await zoneOf(canvas, "Pokoj 01")
    await expect(await first.findByText(mover)).toBeVisible()
    await expect(first.getByText("4 / 4")).toBeVisible()
    await expect((await zoneOf(canvas, "Pokoj 12")).getByText("Volný")).toBeVisible()
    await drag(canvas, mover, /^Bez pokoje/)
    await expect(await board.findByRole("heading", { name: "Bez pokoje (30)" })).toBeVisible()

    // The same with the keyboard: from the panel to a distant room.
    await moveWithKeyboard(canvas, mover, "Pokoj 11")
    await expect(await (await zoneOf(canvas, "Pokoj 11")).findByText(mover)).toBeVisible()
    await expect(await board.findByRole("heading", { name: "Bez pokoje (29)" })).toBeVisible()
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    await settled(canvas)
  }

/**
 * Many participants without a room: the list shows seven and folds the rest, so
 * it no longer pushes the sections below the board down; it unfolds and folds again on request.
 */
export const ManyUnplacedFolded: Story = {
  globals: AT_1440,
  parameters: { placements: CROWDED_STORE },
  play: async ({ canvas }) => {
    const board = await section(canvas)
    await expect(await board.findByRole("heading", { name: "Bez pokoje (30)" })).toBeVisible()
    const unplaced = await unplacedList(canvas)
    await expect(unplaced.items()).toHaveLength(7)
    await expect(unplaced.list.scrollHeight).toBeLessThanOrEqual(unplaced.list.clientHeight)
    // The rooms, not the list, set the board's height.
    const rooms = canvas.getAllByRole("region", { name: /^Pokoj / })
    const roomsBottom = Math.max(...rooms.map((room) => room.getBoundingClientRect().bottom))
    await expect(unplaced.element.getBoundingClientRect().bottom).toBeLessThanOrEqual(roomsBottom)

    const toggle = within(unplaced.element).getByRole("button", {
      name: "Zobrazit všechny (30)",
    })
    await expect(toggle).toHaveAttribute("aria-expanded", "false")
    await userEvent.click(toggle)
    await expect(unplaced.items()).toHaveLength(30)
    await expect(toggle).toHaveAttribute("aria-expanded", "true")
    await expect(toggle).toHaveAccessibleName("Zobrazit méně")
    await userEvent.click(toggle)
    await expect(unplaced.items()).toHaveLength(7)
    await expect(toggle).toHaveFocus()

    // A room still takes a participant straight from the folded list.
    const mover = unplaced.items()[0]!.textContent.trim()
    await drag(canvas, mover, "Pokoj 12")
    await expect(await (await zoneOf(canvas, "Pokoj 12")).findByText(mover)).toBeVisible()
    await expect(await board.findByRole("heading", { name: "Bez pokoje (29)" })).toBeVisible()
    await expect(unplaced.items()).toHaveLength(7)
  },
}

/** A big term at 1024 px: one column of rooms beside the long "Bez pokoje". */
export const CrowdedAt1024: Story = {
  globals: AT_1024,
  parameters: { placements: CROWDED_STORE },
  play: workOnCrowdedBoard(1024),
}

export const CrowdedAt1024Dark: Story = {
  globals: { ...AT_1024, theme: "dark" },
  parameters: { placements: CROWDED_STORE },
  play: workOnCrowdedBoard(1024),
}

/** A big term at 1440 px: two columns of rooms. */
export const CrowdedAt1440: Story = {
  globals: AT_1440,
  parameters: { placements: CROWDED_STORE },
  play: workOnCrowdedBoard(1440),
}

export const CrowdedAt1440Dark: Story = {
  globals: { ...AT_1440, theme: "dark" },
  parameters: { placements: CROWDED_STORE },
  play: workOnCrowdedBoard(1440),
}

/** A big term at 1920 px: three columns of rooms. */
export const CrowdedAt1920: Story = {
  globals: AT_1920,
  parameters: { placements: CROWDED_STORE },
  play: workOnCrowdedBoard(1920),
}

export const CrowdedAt1920Dark: Story = {
  globals: { ...AT_1920, theme: "dark" },
  parameters: { placements: CROWDED_STORE },
  play: workOnCrowdedBoard(1920),
}

/** The hard rule includes attendees with no usable value at organizer width. */
export const MissingValueAt1024: Story = {
  globals: { viewport: { value: "organizer1024", isRotated: false } },
  parameters: { placements: WITHOUT_VALUE_STORE },
  play: async ({ canvas }) => {
    await expect(window.innerWidth).toBe(1024)
    const board = await section(canvas)
    await expect(await board.findByText("Bez určující hodnoty")).toBeVisible()
    const width = await zone(canvas, "Chatka 1")
    await expect(width?.scrollWidth ?? 0).toBeLessThanOrEqual(width?.clientWidth ?? 0)
  },
}

/** Nobody has a room yet: placing is optional, everyone is under "Bez pokoje". */
export const WithoutPlacements: Story = {
  parameters: { placements: WITHOUT_PLACEMENTS_STORE },
  play: async ({ canvas }) => {
    const board = await section(canvas)
    await expect(await board.findByRole("heading", { name: "Bez pokoje (10)" })).toBeVisible()
    for (const roomName of ["Chatka 1", "Chatka 2", "Chatka 3", "Srub u lesa"]) {
      await expect((await zoneOf(canvas, roomName)).getByText("Volný")).toBeVisible()
    }
  },
}

/** Dragged to a room without breaking a rule: saved at once, the occupancy follows. */
export const AssignByDrag: Story = {
  play: async ({ canvas }) => {
    await drag(canvas, "Matěj Procházka", "Chatka 2")
    const chatka2 = await zoneOf(canvas, "Chatka 2")
    await expect(await chatka2.findByText("Matěj Procházka")).toBeVisible()
    await expect(chatka2.getByText("3 / 4")).toBeVisible()
    await expect(
      await (await section(canvas)).findByRole("heading", { name: "Bez pokoje (1)" }),
    ).toBeVisible()
    // Saved: the server's placement replaces the pending one.
    await waitFor(() => expect(chatka2.queryByText("Ukládá se…")).not.toBeInTheDocument())
  },
}

/** While the save runs, the person shows once, at the target, marked as saving. */
export const MoveSaving: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("put", `${PLACEMENTS}/:registrationId`))
  },
  play: async ({ canvas }) => {
    await drag(canvas, "Matěj Procházka", "Chatka 2")
    const chatka2 = await zoneOf(canvas, "Chatka 2")
    const saving = await chatka2.findByText("Ukládá se…")
    await expect(saving).toBeVisible()
    await expect(saving.closest("li")).toHaveTextContent("Matěj Procházka")
    const board = await section(canvas)
    await expect(board.getAllByText("Matěj Procházka")).toHaveLength(1)
    await expect(board.getByRole("heading", { name: "Bez pokoje (1)" })).toBeVisible()
  },
}

/**
 * The placements load once; every reload after that never answers, so a story
 * sees the board between the server's answer and the reload.
 */
const reloadNeverAnswers = () => {
  let isFirst = true
  return http.get(apiUrl(PLACEMENTS), async () => {
    if (isFirst) {
      isFirst = false
      return undefined
    }
    await delay("infinite")
    return HttpResponse.json(null)
  })
}

/** A failed save returns the person to the saved placement, with the error, before the reload. */
export const MoveFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("put", `${PLACEMENTS}/:registrationId`), reloadNeverAnswers())
  },
  play: async ({ canvas }) => {
    await drag(canvas, "Matěj Procházka", "Chatka 2")
    const toast = await within(document.body).findByText(/^Umístění se nepodařilo uložit\./)
    await waitFor(() => expect(toast).toBeVisible())
    const board = await section(canvas)
    await waitFor(() => expect(board.queryByText("Ukládá se…")).not.toBeInTheDocument())
    await expect(
      await (await zoneOf(canvas, "Bez pokoje (2)")).findByText("Matěj Procházka"),
    ).toBeVisible()
    await expect((await zoneOf(canvas, "Chatka 2")).queryByText("Matěj Procházka")).toBeNull()
  },
}

/** Moved from the menu (keyboard alternative): the original room frees its place. */
export const MoveWithMenu: Story = {
  play: async ({ canvas }) => {
    await pick(canvas, "Jakub Novák", "Přesunout do pokoje", /^Chatka 3/)
    await expect(await (await zoneOf(canvas, "Chatka 3")).findByText("Jakub Novák")).toBeVisible()
    const chatka2 = await zoneOf(canvas, "Chatka 2")
    await expect(await chatka2.findByText("1 / 4")).toBeVisible()
    await expect(
      chatka2.getByRole("button", { name: "Chatka 2, 1 ze 4, 3 volná místa" }),
    ).toHaveAccessibleName("Chatka 2, 1 ze 4, 3 volná místa")
  },
}

/** Removed from the room: back under "Bez pokoje", the place is free again. */
export const RemoveFromRoom: Story = {
  play: async ({ canvas }) => {
    await pick(canvas, "Ondřej Černý", "Odebrat z pokoje")
    await expect(
      await (await zoneOf(canvas, "Bez pokoje (3)")).findByText("Ondřej Černý"),
    ).toBeVisible()
    await expect((await zoneOf(canvas, "Chatka 2")).getByText("1 / 4")).toBeVisible()
  },
}

/** Dragged back to "Bez pokoje" works the same as the menu's removal. */
export const RemoveByDrag: Story = {
  play: async ({ canvas }) => {
    await drag(canvas, "Klára Svobodová", /^Bez pokoje/)
    await expect(
      await (await zoneOf(canvas, "Bez pokoje (3)")).findByText("Klára Svobodová"),
    ).toBeVisible()
  },
}

/** A man into a full room of women: mixed and an extra bed; the exception can be locked. */
export const MixedRoomWarning: Story = {
  play: async ({ canvas }) => {
    await drag(canvas, "Matěj Procházka", "Chatka 1")
    const dialog = await findDialog("Chatka 1")
    await expect(dialog.getByText("Umístění porušuje pravidla pokojů")).toBeVisible()
    await expect(
      dialog.getByText("Pokoj bude smíšený podle pravidla Pohlaví: Žena, Muž."),
    ).toBeVisible()
    await expect(dialog.getByText("Účastník obsadí přistýlku.")).toBeVisible()
    await expect(dialog.getByRole("checkbox", { name: "Zamknout umístění" })).not.toBeChecked()
  },
}

/** Confirmed with the lock: saved despite the warning, locked in the room. */
export const ConfirmAndLock: Story = {
  play: async ({ canvas }) => {
    await drag(canvas, "Matěj Procházka", "Chatka 1")
    const dialog = await findDialog("Chatka 1")
    await userEvent.click(dialog.getByRole("checkbox", { name: "Zamknout umístění" }))
    await userEvent.click(dialog.getByRole("button", { name: "Umístit i přesto" }))
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument())
    const chatka1 = await zoneOf(canvas, "Chatka 1")
    await expect(await chatka1.findByText("5 / 5")).toBeVisible()
    await expect(chatka1.getByLabelText("Zamčené umístění")).toBeVisible()
    await expect(chatka1.getByText("Smíšený, výjimka")).toBeVisible()
    await expect(chatka1.getByText("Přistýlka")).toBeVisible()
  },
}

/** A warning moves nobody until it is confirmed; then the move shows as saving. */
export const ConfirmedWarningSaving: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("put", `${PLACEMENTS}/:registrationId`))
  },
  play: async ({ canvas }) => {
    // Open, so its people are rendered.
    const chatka1 = await zoneOf(canvas, "Chatka 1")
    await drag(canvas, "Matěj Procházka", "Chatka 1")
    const dialog = await findDialog("Chatka 1")
    await expect(chatka1.queryByText("Matěj Procházka")).not.toBeInTheDocument()
    await expect(canvas.queryByText("Ukládá se…")).not.toBeInTheDocument()
    await userEvent.click(dialog.getByRole("button", { name: "Umístit i přesto" }))
    // The open dialog hides the board from the accessibility tree, not from view.
    const saving = await canvas.findByText("Ukládá se…")
    const item = saving.closest("li")
    await expect(item).toHaveTextContent("Matěj Procházka")
    await expect(item?.closest('[aria-label="Pokoj Chatka 1"]')).not.toBeNull()
  },
}

/** More people than beds and extra beds: a warning, no lock offered without a mixed room. */
export const OverCapacityWarning: Story = {
  parameters: { placements: NOT_SPLIT_STORE },
  play: async ({ canvas }) => {
    await pick(canvas, "Barbora Veselá", "Umístit do pokoje", /^Srub u lesa/)
    const dialog = await findDialog("Srub u lesa")
    await expect(dialog.getByText("Pokoj překročí kapacitu lůžek a přistýlek.")).toBeVisible()
    await expect(dialog.queryByRole("checkbox")).not.toBeInTheDocument()
    await userEvent.click(dialog.getByRole("button", { name: "Umístit i přesto" }))
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument())
    await expect(
      (await zoneOf(canvas, "Srub u lesa")).getByRole("button", {
        name: /Překročena kapacita/i,
      }),
    ).toBeVisible()
  },
}

/**
 * The first save answers 409 `placement_warnings` with these warnings, as if
 * the room changed meanwhile; later saves reach the in-memory backend. Every
 * request body is recorded.
 */
const roomChangedOnce = (warnings: string[], sent: unknown[]) => {
  let isFirst = true
  return http.put(apiUrl(`${PLACEMENTS}/:registrationId`), async ({ request }) => {
    sent.push(await request.clone().json())
    if (!isFirst) return undefined
    isFirst = false
    return HttpResponse.json(
      { statusCode: 409, code: "placement_warnings", message: "Pravidla pokoje.", warnings },
      { status: 409 },
    )
  })
}

const sentToServerWarning: unknown[] = []

/**
 * The server found a warning the board didn't show (someone else placed
 * meanwhile): the dialog asks about it, and confirming sends exactly the
 * warnings the server reported.
 */
export const WarningFoundByServer: Story = {
  beforeEach: ({ msw }) => {
    sentToServerWarning.length = 0
    msw.use(roomChangedOnce(["over_capacity"], sentToServerWarning))
  },
  play: async ({ canvas }) => {
    await drag(canvas, "Matěj Procházka", "Chatka 2")
    const dialog = await findDialog("Chatka 2")
    await expect(dialog.getByText("Pokoj překročí kapacitu lůžek a přistýlek.")).toBeVisible()
    await expect(
      dialog.getByText("Pokoj se mezitím změnil. Upozornění jsou aktuální."),
    ).toBeVisible()
    await userEvent.click(dialog.getByRole("button", { name: "Umístit i přesto" }))
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument())
    await expect(sentToServerWarning.at(-1)).toMatchObject({ confirmWarnings: ["over_capacity"] })
    await expect(
      await (await zoneOf(canvas, "Chatka 2")).findByText("Matěj Procházka"),
    ).toBeVisible()
  },
}

const sentBeforeReload: unknown[] = []

/**
 * The board showed no warning, but the server found one: the move stops
 * showing as saving as soon as the server refuses it, while the placements
 * reload for the dialog.
 */
export const WarningFoundByServerWhileReloading: Story = {
  beforeEach: ({ msw }) => {
    sentBeforeReload.length = 0
    msw.use(roomChangedOnce(["over_capacity"], sentBeforeReload), reloadNeverAnswers())
  },
  play: async ({ canvas }) => {
    const chatka2 = await zoneOf(canvas, "Chatka 2")
    await drag(canvas, "Matěj Procházka", "Chatka 2")
    await waitFor(() => expect(sentBeforeReload).toHaveLength(1))
    const board = await section(canvas)
    await waitFor(() => expect(board.queryByText("Ukládá se…")).not.toBeInTheDocument())
    await expect(chatka2.queryByText("Matěj Procházka")).toBeNull()
    await expect(
      within(await zone(canvas, "Bez pokoje (2)")).getByText("Matěj Procházka"),
    ).toBeVisible()
    await expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument()
  },
}

const sentWhileConfirming: unknown[] = []

/**
 * The room changed while the organizer confirmed: the dialog shows the
 * server's warnings, keeps the chosen lock, and the next confirmation saves
 * the locked exception.
 */
export const RoomChangedWhileConfirming: Story = {
  beforeEach: ({ msw }) => {
    sentWhileConfirming.length = 0
    msw.use(
      // The board's own check opens the dialog first, so the first save is the confirmation.
      roomChangedOnce(["mixed", "extra_bed", "over_capacity"], sentWhileConfirming),
    )
  },
  play: async ({ canvas }) => {
    await drag(canvas, "Matěj Procházka", "Chatka 1")
    let dialog = await findDialog("Chatka 1")
    await userEvent.click(dialog.getByRole("checkbox", { name: "Zamknout umístění" }))
    await userEvent.click(dialog.getByRole("button", { name: "Umístit i přesto" }))
    await expect(
      await dialog.findByText("Pokoj se mezitím změnil. Upozornění jsou aktuální."),
    ).toBeVisible()
    dialog = await findDialog("Chatka 1")
    await expect(dialog.getByText("Pokoj překročí kapacitu lůžek a přistýlek.")).toBeVisible()
    await expect(dialog.getByRole("checkbox", { name: "Zamknout umístění" })).toBeChecked()
    await userEvent.click(dialog.getByRole("button", { name: "Umístit i přesto" }))
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument())
    await expect(sentWhileConfirming.at(-1)).toMatchObject({
      confirmWarnings: ["mixed", "extra_bed", "over_capacity"],
      lock: true,
    })
    await expect(
      await (await zoneOf(canvas, "Chatka 1")).findByLabelText("Zamčené umístění"),
    ).toBeVisible()
  },
}

/** A room turned mixed after placing (a changed answer): a warning nobody confirmed. */
export const RoomTurnedMixed: Story = {
  parameters: { placements: TURNED_MIXED_STORE },
  play: async ({ canvas }) => {
    const chatka2 = await zoneOf(canvas, "Chatka 2")
    await expect(await chatka2.findByText("Smíšený pokoj")).toBeVisible()
    await expect((await zoneOf(canvas, "Srub u lesa")).getByText("Smíšený, výjimka")).toBeVisible()
  },
}

/** Cancelled: nothing is saved, the participant stays without a room. */
export const CancelWarning: Story = {
  play: async ({ canvas }) => {
    await drag(canvas, "Matěj Procházka", "Chatka 1")
    const dialog = await findDialog("Chatka 1")
    await userEvent.click(dialog.getByRole("button", { name: "Zrušit" }))
    await expect(
      (await zoneOf(canvas, "Bez pokoje (2)")).getByText("Matěj Procházka"),
    ).toBeVisible()
  },
}

/** Locked and unlocked from the participant's menu. */
export const LockAndUnlock: Story = {
  globals: { theme: "dark" },
  play: async ({ canvas }) => {
    await pick(canvas, "Jakub Novák", "Zamknout umístění")
    const lockedIcon = await (await zoneOf(canvas, "Chatka 2")).findByLabelText("Zamčené umístění")
    await expect(lockedIcon).toBeVisible()
    await userEvent.hover(lockedIcon)
    await expect(
      await within(document.body).findByRole("tooltip", {
        name: "Změna pokoje vyžaduje odemčení",
      }),
    ).toHaveAttribute("role", "tooltip")
    await userEvent.keyboard("{Escape}")
    await waitFor(() =>
      expect(within(document.body).queryByRole("tooltip")).not.toBeInTheDocument(),
    )
    await pick(canvas, "Petr Kučera", "Odemknout umístění")
    await waitFor(async () =>
      expect(
        (await zoneOf(canvas, "Srub u lesa")).getAllByLabelText("Zamčené umístění"),
      ).toHaveLength(1),
    )
  },
}

/** A locked placement offers only unlocking: no move, no removal, no drag. */
export const LockedStays: Story = {
  play: async ({ canvas }) => {
    const menu = within(await openPersonMenu(canvas, "Petr Kučera"))
    const unlock = menu.getByRole("menuitem", { name: "Odemknout umístění" })
    await waitFor(() => expect(unlock).toBeVisible())
    await expect(menu.queryByRole("menuitem", { name: "Odebrat z pokoje" })).not.toBeInTheDocument()
    await expect(
      menu.queryByRole("menuitem", { name: "Přesunout do pokoje" }),
    ).not.toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(within(document.body).queryByRole("menu")).not.toBeInTheDocument())
    const item = (await (await section(canvas)).findByText("Petr Kučera")).closest("li")
    await expect(item).toHaveAttribute("draggable", "false")
  },
}

/** A room no longer available in the term keeps its people, takes nobody new. */
export const UnavailableRoom: Story = {
  parameters: { placements: UNAVAILABLE_ROOM_STORE },
  play: async ({ canvas }) => {
    await expect(
      await (await zoneOf(canvas, "Srub u lesa")).findByText("Nedostupný pokoj"),
    ).toBeVisible()
    await openPersonMenu(canvas, "Matěj Procházka")
    const body = within(document.body)
    await userEvent.click(await body.findByRole("menuitem", { name: "Umístit do pokoje" }))
    await expect(await body.findByRole("menuitem", { name: /^Chatka 3/ })).toBeInTheDocument()
    await expect(body.queryByRole("menuitem", { name: /^Srub u lesa/ })).not.toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(body.queryByRole("menu")).not.toBeInTheDocument())
  },
}

/** The confirmed save failed: the dialog stays open with the error, nothing moved. */
export const ConfirmFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("put", `${PLACEMENTS}/:registrationId`))
  },
  play: async ({ canvas }) => {
    await drag(canvas, "Matěj Procházka", "Chatka 1")
    const dialog = await findDialog("Chatka 1")
    await userEvent.click(dialog.getByRole("button", { name: "Umístit i přesto" }))
    await expect(await dialog.findByText("Umístění se nepodařilo uložit")).toBeVisible()
    await expect(dialog.getByRole("button", { name: "Umístit i přesto" })).toBeEnabled()
  },
}

/** Rooms are not split: no values shown, people of any answer share a room without a warning. */
export const NotSplit: Story = {
  parameters: { placements: NOT_SPLIT_STORE },
  play: async ({ canvas }) => {
    const board = await section(canvas)
    await expect(await board.findByText("Matěj Procházka")).toBeVisible()
    await expect(board.queryByText("Muž")).not.toBeInTheDocument()
    await drag(canvas, "Matěj Procházka", "Chatka 3")
    await expect(
      await (await zoneOf(canvas, "Chatka 3")).findByText("Matěj Procházka"),
    ).toBeVisible()
  },
}

export const NoConfirmedParticipants: Story = {
  parameters: { placements: WITHOUT_PEOPLE_STORE },
  play: async ({ canvas }) => {
    await expect(
      await (await section(canvas)).findByText("V termínu nejsou potvrzení účastníci"),
    ).toBeVisible()
  },
}

export const NoRooms: Story = {
  parameters: { placements: WITHOUT_ROOMS_STORE },
  play: async ({ canvas }) => {
    await expect(
      await (await section(canvas)).findByText("V termínu nejsou dostupné pokoje"),
    ).toBeVisible()
  },
}

export const Loading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", PLACEMENTS))
  },
  play: async ({ canvas }) => {
    await expect(
      await (await section(canvas)).findByRole("status", { name: "Načítání rozdělení do pokojů" }),
    ).toBeVisible()
  },
}

export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", PLACEMENTS))
  },
  play: async ({ canvas }) => {
    await expect(
      await (await section(canvas)).findByText("Rozdělení do pokojů se nepodařilo načíst"),
    ).toBeVisible()
  },
}

/** The placements are not published yet: publishing shows them to the term's participants. */
export const Publish: Story = {
  play: async ({ canvas }) => {
    const board = await section(canvas)
    const toggle = await board.findByRole("switch", { name: "Zveřejnit rozdělení" })
    await expect(toggle).not.toBeChecked()
    await userEvent.click(toggle)
    await showsText("Rozdělení je zveřejněné účastníkům.")
    await waitFor(() => expect(toggle).toBeChecked())
  },
}

/** A published term: taking it back hides the rooms from its participants again. */
export const Unpublish: Story = {
  parameters: { publication: { [OPEN_EVENT.terms[0]!.id]: PUBLISHED_AT } },
  play: async ({ canvas }) => {
    const board = await section(canvas)
    const toggle = await board.findByRole("switch", { name: "Zveřejnit rozdělení" })
    await waitFor(() => expect(toggle).toBeChecked())
    await userEvent.click(toggle)
    await showsText("Zveřejnění rozdělení je zrušené.")
    await waitFor(() => expect(toggle).not.toBeChecked())
  },
}

/** The change failed: the state stays as it was and the organizer can try again. */
export const PublishFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("put", PUBLICATION))
  },
  play: async ({ canvas }) => {
    const board = await section(canvas)
    const toggle = await board.findByRole("switch", { name: "Zveřejnit rozdělení" })
    await userEvent.click(toggle)
    await showsText("Zveřejnění se nepodařilo změnit. Zkuste to prosím znovu.")
    await expect(toggle).not.toBeChecked()
    await waitFor(() => expect(toggle).toBeEnabled())
  },
}

/** The state failed to load: an error with a retry, never an unpublished switch. */
export const PublicationLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", PUBLICATION))
  },
  play: async ({ canvas }) => {
    const board = await section(canvas)
    await expect(
      await board.findByText("Stav zveřejnění se nepodařilo načíst", undefined, { timeout: 5000 }),
    ).toBeVisible()
    await expect(board.getByRole("button", { name: "Zkusit znovu" })).toBeVisible()
    await expect(
      board.queryByRole("switch", { name: "Zveřejnit rozdělení" }),
    ).not.toBeInTheDocument()
  },
}
