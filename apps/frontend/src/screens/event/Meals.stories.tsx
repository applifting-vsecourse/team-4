import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { delay, http, HttpResponse } from "msw"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { apiUrl, failOn, failsOnRefresh, neverAnswer } from "@/screens/msw"
import {
  AT_1440,
  AT_1920,
  eventUrl,
  organizerBackend,
  screenMeta,
  showsHeading,
} from "@/screens/screenMeta"
import { refresh, showsText } from "@/screens/steps"

import { mealHandlers } from "@/features/meals/fixtures/handlers"
import {
  MEAL_OVERVIEW,
  MEAL_OVERVIEW_EMPTY,
  MEAL_OVERVIEW_LONG,
  MEAL_OVERVIEW_MANY_NOTES,
  MEAL_OVERVIEW_NO_NOTES,
} from "@/features/meals/fixtures/meals"

const MEALS = "/organizations/:organizationId/events/:eventId/meals/:termId"

const meta = {
  title: "Screens/Event/Meals",
  ...screenMeta,
  args: { url: eventUrl("/meals") },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

/** From the selected event's management, Stravování opens the meal counts of its first term. */
export const OpenFromEvent: Story = {
  args: { url: eventUrl() },
  play: async ({ canvas }) => {
    const navigation = await canvas.findByRole(
      "navigation",
      { name: "Navigace organizace a akce" },
      { timeout: 5000 },
    )
    await userEvent.click(within(navigation).getByRole("link", { name: "Stravování" }))
    await showsHeading("Denní počty strávníků")({ canvas })
    await expect(within(navigation).getByRole("link", { name: "Stravování" })).toHaveAttribute(
      "aria-current",
      "page",
    )
  },
}

/** Every day of the term, both ends included, by the categories somebody belongs to. */
export const DailyCounts: Story = {
  globals: { viewport: { value: "organizer1024", isRotated: false } },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole(
      "region",
      { name: "Tabulka stravování po dnech" },
      { timeout: 5000 },
    )
    const rows = within(table).getAllByRole("row")
    // The header and 14 days: 4. 7. (Sunday) to 17. 7. 2027.
    await expect(rows).toHaveLength(15)
    await expect(within(rows[1]!).getByText("ne 4. 7. 2027")).toBeVisible()
    await expect(within(rows[14]!).getByText("so 17. 7. 2027")).toBeVisible()
    // The header uses short marks, the legend above the table names the ones in use.
    for (const name of ["ZÁK", "VEG", "VGN", "VEG + BLK", "BLP", "Celkem osob"]) {
      await expect(within(table).getByRole("columnheader", { name })).toBeVisible()
    }
    const legend = within(canvas.getAllByRole("list", { name: "Legenda zkratek" })[0]!)
    for (const text of [
      "Základní strava",
      "Vegetariánská",
      "Veganská",
      "Bezlepková",
      "Bezlaktózová",
    ]) {
      await expect(legend.getByText(text, { exact: false })).toBeVisible()
    }
    // The day column is fixed; the count columns, the persons one included, share the
    // rest of the card equally, so their width follows how many there are.
    const headers = within(table).getAllByRole("columnheader")
    const width = (header: HTMLElement) => Math.round(header.getBoundingClientRect().width)
    const countWidths = headers.slice(1).map(width)
    await expect(Math.max(...countWidths) - Math.min(...countWidths)).toBeLessThanOrEqual(1)
    for (const header of headers) {
      await expect(header.scrollWidth).toBeLessThanOrEqual(header.clientWidth)
    }
    await expect(width(headers[0]!)).toBeLessThan(countWidths[0]! + 100)
    // A combination stays on one line, so the table needs no sideways scrolling.
    await expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth)
    // A category nobody belongs to is not a column, nor in the legend.
    await expect(within(table).queryByRole("columnheader", { name: "BLK" })).not.toBeInTheDocument()
    // The categories add up to the day's total.
    const cells = within(rows[1]!)
      .getAllByRole("cell")
      .map((cell) => Number(cell.textContent))
      .slice(1)
    const total = cells.pop()
    await expect(cells.reduce((sum, count) => sum + count, 0)).toBe(total)
    await expect(total).toBe(MEAL_OVERVIEW.participants)
  },
}

/** With few categories the count columns are wider, so a date and its counts stay together. */
export const FewCategories: Story = {
  globals: AT_1440,
  beforeEach: ({ msw }) => {
    msw.use(
      ...mealHandlers.overview([
        {
          ...MEAL_OVERVIEW_NO_NOTES,
          days: MEAL_OVERVIEW_NO_NOTES.days.map((day) => ({
            ...day,
            categories: day.categories.slice(0, 1),
            total: day.categories[0]!.count,
          })),
        },
      ]),
    )
  },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole(
      "region",
      { name: "Tabulka stravování po dnech" },
      { timeout: 5000 },
    )
    const headers = within(table).getAllByRole("columnheader")
    await expect(headers).toHaveLength(3)
    await expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth)
    const day = headers[0]!.getBoundingClientRect().width
    await expect(headers[1]!.getBoundingClientRect().width).toBeGreaterThan(day * 2)
  },
}

/** The notes with the participant stay in the app; they are not read as diets. */
export const Notes: Story = {
  globals: AT_1440,
  play: async ({ canvas }) => {
    const notes = await canvas.findByRole(
      "region",
      { name: "Poznámky ke stravě" },
      { timeout: 5000 },
    )
    // The whole line opens the registration on Potřeby, at the diet.
    const open = within(notes).getByRole("link", { name: /Eliška Svobodová/ })
    await expect(open).toHaveAttribute(
      "href",
      expect.stringMatching(/\/registrations\/[^?#]+#strava$/),
    )
    await expect(within(open).getByText("Alergie na ořechy, stopy nevadí.")).toBeVisible()
    // The note title is level with the counts' title.
    const counts = canvas.getByRole("heading", { name: "Denní počty strávníků" })
    const title = within(notes).getByRole("heading", { name: "Poznámky ke stravě" })
    await expect(
      Math.abs(title.getBoundingClientRect().top - counts.getBoundingClientRect().top),
    ).toBeLessThan(2)
    // The cards start at the same height, and the actions end where the table ends.
    const table = canvas.getByRole("region", { name: "Tabulka stravování po dnech" })
    const card = table.closest("[data-slot=card]")!
    const notesCard = notes.querySelector("[data-slot=card]")!
    await expect(
      Math.abs(card.getBoundingClientRect().top - notesCard.getBoundingClientRect().top),
    ).toBeLessThan(2)
    await expect(
      Math.abs(
        canvas.getByRole("button", { name: "Vytisknout" }).getBoundingClientRect().right -
          card.getBoundingClientRect().right,
      ),
    ).toBeLessThan(2)
  },
}

// Aktualizovat and Vytisknout end where the table's card ends.
const expectActionsAtTableEdge = async (canvas: StoryContext["canvas"], table: HTMLElement) => {
  const card = table.closest("[data-slot=card]")!
  const print = canvas.getByRole("button", { name: "Vytisknout" })
  await expect(
    Math.abs(print.getBoundingClientRect().right - card.getBoundingClientRect().right),
  ).toBeLessThan(2)
}

const sideBySide = async (canvas: StoryContext["canvas"]) => {
  const table = await canvas.findByRole(
    "region",
    { name: "Tabulka stravování po dnech" },
    { timeout: 5000 },
  )
  const notes = canvas.getByRole("region", { name: "Poznámky ke stravě" })
  // The notes sit beside the counts and start at their top.
  await expect(notes.getBoundingClientRect().left).toBeGreaterThanOrEqual(
    table.getBoundingClientRect().right,
  )
  await expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth)
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  return { table, notes }
}

/** At 1440 px the notes are a column beside the daily counts. */
export const WideDesktop: Story = {
  globals: { viewport: { value: "organizer1440", isRotated: false } },
  play: async ({ canvas }) => {
    await sideBySide(canvas)
  },
}

/** At 1920 px the extra width goes to the counts; the notes keep their column. */
export const WidestDesktop: Story = {
  globals: { viewport: { value: "organizer1920", isRotated: false } },
  play: async ({ canvas }) => {
    const { table, notes } = await sideBySide(canvas)
    await expect(table.clientWidth).toBeGreaterThan(1000)
    await expect(notes.clientWidth).toBeLessThan(450)
    await expectActionsAtTableEdge(canvas, table)
  },
}

/** Without notes the counts take the whole width and nothing is reserved for them. */
export const NoNotes: Story = {
  globals: AT_1440,
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_NO_NOTES]))
  },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole(
      "region",
      { name: "Tabulka stravování po dnech" },
      { timeout: 5000 },
    )
    await expect(canvas.queryByRole("region", { name: "Poznámky ke stravě" })).toBeNull()
    // The panel is only as wide as the table needs, and the actions end at the table's edge.
    const panel = table.closest("[role=tabpanel]")!
    await expect(panel.getBoundingClientRect().width).toBeLessThanOrEqual(1024)
    await expect(table.clientWidth).toBeGreaterThan(800)
    await expectActionsAtTableEdge(canvas, table)
  },
}

/** Many and long notes stay with their person and their link, and scroll with the page. */
export const ManyNotes: Story = {
  globals: AT_1920,
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_MANY_NOTES]))
  },
  play: async ({ canvas }) => {
    const { notes } = await sideBySide(canvas)
    const item = within(
      within(notes)
        .getByText(/Bohumila-Alexandra/)
        .closest("li")!,
    )
    await expect(item.getByText(/křížové kontaminace/)).toBeVisible()
    await expect(item.getByRole("link")).toHaveAttribute("href", expect.stringContaining("#strava"))
    await expect(within(notes).getAllByRole("listitem")).toHaveLength(8)
  },
}

/** The other term is chosen in the URL, and keeps its own counts. */
export const OtherTerm: Story = {
  play: async ({ canvas }) => {
    await canvas.findByRole("region", { name: "Tabulka stravování po dnech" }, { timeout: 5000 })
    await userEvent.click(canvas.getByRole("tab", { name: "Turnus 2" }))
    await showsText("V termínu zatím nejsou potvrzení účastníci")
    await expect(canvas.getByRole("link", { name: "Přejít na přihlášky" })).toBeVisible()
  },
}

/** An empty term stays inert while another term loads, so its message is not taken for the new term's. */
export const EmptyTermWhileSwitching: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(MEALS), async ({ params }) => {
        if (params.termId === MEAL_OVERVIEW.termId) {
          return HttpResponse.json({ ...MEAL_OVERVIEW_EMPTY, termId: MEAL_OVERVIEW.termId })
        }
        await delay("infinite")
        return HttpResponse.json({})
      }),
    )
  },
  play: async ({ canvas }) => {
    const empty = await canvas.findByText(
      "V termínu zatím nejsou potvrzení účastníci",
      {},
      { timeout: 5000 },
    )
    await userEvent.click(canvas.getByRole("tab", { name: "Turnus 2" }))
    await waitFor(() => expect(empty.closest("[inert]")).not.toBeNull())
    await expect(
      canvas.getByRole("link", { name: "Přejít na přihlášky", hidden: true }),
    ).toBeInTheDocument()
  },
}

/** The printout is a separate summary on the page, without names, notes or health data. */
export const PrintSummary: Story = {
  play: async ({ canvas }) => {
    await canvas.findByRole("region", { name: "Tabulka stravování po dnech" }, { timeout: 5000 })
    await expect(await canvas.findByRole("button", { name: "Vytisknout" })).toBeEnabled()
    const summary = canvas.getByLabelText("Souhrn stravování pro kuchyň", { selector: "article" })
    await expect(
      within(summary).getByRole("heading", { name: /Letní tábor Modrá Hora 2027/, hidden: true }),
    ).toBeInTheDocument()
    await expect(
      within(summary).getByText(/Turnus 1 · 4\. 7\. – 17\. 7\. 2027/),
    ).toBeInTheDocument()
    await expect(within(summary).getByText(/Vytvořeno/)).toBeInTheDocument()
    await expect(
      within(summary).getByRole("list", { name: "Legenda zkratek", hidden: true }),
    ).toBeInTheDocument()
    await expect(
      within(summary).getByRole("columnheader", { name: "VEG + BLK", hidden: true }),
    ).toBeInTheDocument()
    await expect(within(summary).queryByText(/Svobodová|ořechy/)).not.toBeInTheDocument()
    // Hidden on screen; only shown by the browser when printing.
    await expect(summary).not.toBeVisible()
  },
}

export const Loading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", MEALS))
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("status", { name: "Načítání stravování" }, { timeout: 5000 }),
    ).toBeVisible()
  },
}

/** A failed first load is not shown as empty and offers a retry. */
export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", MEALS))
  },
  play: async ({ canvas }) => {
    await showsText("Stravování se nepodařilo načíst")
    await expect(canvas.getByRole("button", { name: "Zkusit znovu" })).toBeVisible()
    await expect(
      canvas.queryByText("V termínu zatím nejsou potvrzení účastníci"),
    ).not.toBeInTheDocument()
  },
}

/** A failed refresh keeps the last counts and says so. */
export const RefreshFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failsOnRefresh("get", MEALS, MEAL_OVERVIEW))
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("region", { name: "Tabulka stravování po dnech" }, { timeout: 5000 })
    await refresh(canvas)
    await showsText("Aktualizace se nezdařila")
    await waitFor(() =>
      expect(canvas.getByRole("region", { name: "Tabulka stravování po dnech" })).toBeVisible(),
    )
  },
}

/** A term of 45 days lists every day; the printout continues on further pages. */
export const LongTerm: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_LONG]))
  },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole(
      "region",
      { name: "Tabulka stravování po dnech" },
      { timeout: 5000 },
    )
    await expect(within(table).getAllByRole("row")).toHaveLength(46)
    await expect(within(table).getByText("út 14. 9. 2027")).toBeVisible()
  },
}

/** On a phone the days are a compact list with the weekday, the total and the used categories. */
export const MobileDays: Story = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  play: async ({ canvas }) => {
    const heading = await canvas.findByRole(
      "heading",
      { name: "Denní počty strávníků" },
      { timeout: 5000 },
    )
    const section = within(heading.closest("section")!)
    // One item per day of the term (the table is in the page, but hidden).
    const days = within(await section.findAllByRole("list").then((lists) => lists[0]!))
    await expect(days.getByText("ne 4. 7. 2027")).toBeVisible()
    await expect(days.getAllByText(/Celkem osob/)).toHaveLength(14)
    await expect(section.getAllByText("Vegetariánská + Bezlaktózová")[0]).toBeVisible()
    // The wide table is only for larger screens.
    await expect(section.queryByRole("region", { name: "Tabulka stravování po dnech" })).toBeNull()
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    // The notes stack too, so the line that opens the registration is in reach.
    const open = canvas.getByRole("link", { name: /Eliška Svobodová/ })
    await expect(open).toBeVisible()
    await expect(open.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth)
  },
}
