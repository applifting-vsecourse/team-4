import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { delay, http, HttpResponse } from "msw"
import { toast } from "sonner"
import { expect, screen, spyOn, userEvent, waitFor, within } from "storybook/test"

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
  MEAL_OVERVIEW_ALL_CATEGORIES,
  MEAL_OVERVIEW_BASIC_ONLY,
  MEAL_OVERVIEW_EMPTY,
  MEAL_OVERVIEW_LONG,
  MEAL_OVERVIEW_MANY_NOTES,
  MEAL_OVERVIEW_NO_BASIC,
  MEAL_OVERVIEW_NO_NOTES,
  MEAL_OVERVIEW_ONE_DAY,
} from "@/features/meals/fixtures/meals"
import { planHandlers } from "@/features/plans/fixtures/handlers"
import { FREE_PLAN } from "@/features/plans/fixtures/plans"
import { NO_NEEDS } from "@/features/registrations/api/registrationSchemas"
import { makeRegistrationDetail } from "@/features/registrations/fixtures/registrations"

const MEALS = "/organizations/:organizationId/events/:eventId/meals/:termId"
const PLAN = "/organizations/:organizationId/events/:eventId/plan"
const REGISTRATION = "/organizations/:organizationId/events/:eventId/registrations/:registrationId"
const ELISKA_ID = MEAL_OVERVIEW.notes[0]!.registrationId

const meta = {
  title: "Screens/Event/Meals",
  ...screenMeta,
  args: { url: eventUrl("/meals") },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
    // Install this handler after the organizer defaults so these needs win
    // over the generic registration-detail fixture.
    msw.use(
      http.get(apiUrl(REGISTRATION), ({ params }) => {
        const isEliska = params.registrationId === ELISKA_ID
        return HttpResponse.json(
          makeRegistrationDetail({
            id: String(params.registrationId),
            firstName: isEliska ? "Eliška" : "Jakub",
            lastName: isEliska ? "Svobodová" : "Dvořák",
            needs: {
              ...NO_NEEDS,
              hasNoDietRestriction: !isEliska,
              diet: isEliska ? ["vegetarian", "lactose_free"] : [],
            },
          }),
        )
      }),
    )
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
    const overview = canvas.getByRole("region", { name: "Denní počty strávníků" })
    await expect(within(overview).getByText("4. 7. – 17. 7. 2027")).toBeVisible()
    await expect(within(overview).queryByText("Turnus 1")).toBeNull()
    await expect(
      within(overview).getByText("Každý účastník je započítán v jedné variantě nebo kombinaci."),
    ).toBeVisible()
    const activeTermTab = canvas.getByRole("tab", { selected: true })
    await expect(getComputedStyle(activeTermTab).borderTopColor).not.toBe("rgba(0, 0, 0, 0)")
    const rows = within(table).getAllByRole("row")
    // The header and 14 days: 4. 7. (Sunday) to 17. 7. 2027.
    await expect(rows).toHaveLength(15)
    await expect(within(rows[1]!).getByText("ne 4. 7. 2027")).toBeVisible()
    await expect(within(rows[14]!).getByText("so 17. 7. 2027")).toBeVisible()
    // Multiple categories use short marks; the nearby legend names each one.
    for (const name of [/^ZÁK$/, /^VEG$/, /^VGN$/, /^VEG \+ BLK$/, /^BLP$/, /^Celkem osob$/]) {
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
    const basicHeader = within(table).getByRole("columnheader", { name: /ZÁK/ })
    await expect(basicHeader).toHaveAttribute("scope", "col")
    const basicTooltipTrigger = within(basicHeader).getByRole("button", { name: /ZÁK/ })
    basicTooltipTrigger.focus()
    await expect(await screen.findByRole("tooltip")).toHaveTextContent("Základní strava")
    await userEvent.keyboard("{Escape}")
    await expect(screen.getByRole("tooltip")).toHaveAttribute("data-state", "closed")
    const headers = within(table).getAllByRole("columnheader")
    const width = (header: HTMLElement) => Math.round(header.getBoundingClientRect().width)
    await expect(width(headers[0]!)).toBeGreaterThanOrEqual(144)
    await expect(width(headers.at(-1)!)).toBeGreaterThanOrEqual(128)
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

/** A sparse table stays compact while the surrounding section keeps its full width. */
export const FewCategories: Story = {
  globals: AT_1440,
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_BASIC_ONLY]))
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
    await expect(within(table).getByRole("columnheader", { name: "Základní strava" })).toBeVisible()
    await expect(canvas.queryByRole("list", { name: "Legenda zkratek" })).toBeNull()
    const tableElement = table.querySelector<HTMLTableElement>('[data-slot="table"]')!
    const overview = canvas.getByRole("region", { name: "Denní počty strávníků" })
    const panel = table.closest("[role=tabpanel]")!
    await expect(panel.clientWidth).toBeGreaterThan(1000)
    await expect(Math.abs(panel.clientWidth - overview.clientWidth)).toBe(48)
    await expect(table.clientWidth).toBeLessThan(overview.clientWidth)
    await expect(getComputedStyle(headers[0]!).textAlign).toBe("left")
    await expect(getComputedStyle(headers[1]!).textAlign).toBe("right")
    const print = canvas.getByRole("button", { name: "Vytisknout" })
    await expect(
      Math.abs(print.getBoundingClientRect().right - overview.getBoundingClientRect().right),
    ).toBeLessThan(2)
    await expect(
      Math.abs(tableElement.getBoundingClientRect().width - table.clientWidth),
    ).toBeLessThan(2)
    await expect(tableElement.getBoundingClientRect().left).toBeLessThanOrEqual(
      table.getBoundingClientRect().left + 2,
    )
    const firstBodyRow = within(table).getAllByRole("row")[1]!
    const stickyEdges = firstBodyRow.querySelectorAll<HTMLElement>("[data-meal-edge]")
    await expect(window.getComputedStyle(tableElement).backgroundColor).toBe(
      window.getComputedStyle(stickyEdges[0]!).backgroundColor,
    )
    await expect(window.getComputedStyle(stickyEdges[0]!).backgroundColor).toBe(
      window.getComputedStyle(stickyEdges[1]!).backgroundColor,
    )
    await expect(window.getComputedStyle(table).borderRadius).not.toBe("0px")
  },
}

/** A basic-only menu uses the full category label without a redundant legend. */
export const BasicOnly: Story = {
  globals: AT_1440,
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_BASIC_ONLY]))
  },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole("region", { name: "Tabulka stravování po dnech" })
    await expect(within(table).getAllByRole("columnheader")).toHaveLength(3)
    await expect(within(table).getByRole("columnheader", { name: "Základní strava" })).toBeVisible()
    await expect(canvas.queryByRole("list", { name: "Legenda zkratek" })).toBeNull()
    await expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth)
  },
}

/** One day and one category still fill the row, with no notes or legend. */
export const OneDayOneCategory: Story = {
  globals: { viewport: { value: "organizer1024", isRotated: false } },
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_ONE_DAY]))
  },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole("region", { name: "Tabulka stravování po dnech" })
    await expect(within(table).getAllByRole("row")).toHaveLength(2)
    await expect(within(table).getByRole("columnheader", { name: "Základní strava" })).toBeVisible()
    await expect(within(table).getByText("ne 4. 7. 2027")).toBeVisible()
    await expect(within(table).getAllByText("24")).toHaveLength(2)
    await expect(canvas.queryByRole("region", { name: "Poznámky ke stravě" })).toBeNull()
    await expect(canvas.queryByRole("list", { name: "Legenda zkratek" })).toBeNull()
  },
}

/** Dietary columns can exist without the basic meal category. */
export const WithoutBasic: Story = {
  globals: AT_1440,
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_NO_BASIC]))
  },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole("region", { name: "Tabulka stravování po dnech" })
    await expect(within(table).getByRole("columnheader", { name: "Veganská" })).toBeVisible()
    await expect(within(table).queryByRole("columnheader", { name: /ZÁK/ })).toBeNull()
    await expect(canvas.queryByRole("list", { name: "Legenda zkratek" })).toBeNull()
  },
}

/** The full supported set scrolls inside the table region without widening the page. */
export const ManyDietColumns: Story = {
  globals: { viewport: { value: "organizer1024", isRotated: false } },
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_ALL_CATEGORIES]))
  },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole("region", { name: "Tabulka stravování po dnech" })
    await expect(within(table).getAllByRole("columnheader")).toHaveLength(18)
    await expect(table.scrollWidth).toBeGreaterThan(table.clientWidth)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    const cells = within(table).getAllByRole("row")[1]!.querySelectorAll("th, td")
    await expect(getComputedStyle(cells[0]!).position).toBe("sticky")
    table.focus()
    await userEvent.keyboard("{ArrowRight}")
    await expect(table.scrollLeft).toBeGreaterThan(0)
    // The later day supplies the remaining categories and the first day has explicit zeros.
    await expect(within(table).getAllByRole("row")[1]!.textContent).toContain("0")
    await expect(within(table).getAllByRole("row")[2]!.textContent).toContain("15")
  },
}

/** At a sufficiently wide container both edge columns remain fixed while categories scroll. */
export const WideManyDietColumns: Story = {
  globals: AT_1920,
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_ALL_CATEGORIES]))
  },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole("region", { name: "Tabulka stravování po dnech" })
    await expect(table.scrollWidth).toBeGreaterThan(table.clientWidth)
    const firstRow = within(table).getAllByRole("row")[1]!
    const cells = firstRow.querySelectorAll("th, td")
    await expect(getComputedStyle(cells[0]!).position).toBe("sticky")
    await expect(getComputedStyle(cells[cells.length - 1]!).position).toBe("sticky")
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
}

/** Dark surfaces keep the total column distinct and opaque. */
export const DarkTheme: Story = {
  globals: { ...AT_1440, theme: "dark" },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole("region", { name: "Tabulka stravování po dnech" })
    const total = within(table).getAllByRole("row")[1]!.lastElementChild!
    await expect(document.documentElement.classList.contains("dark")).toBe(true)
    await expect(getComputedStyle(total).backgroundColor).not.toBe("rgba(0, 0, 0, 0)")
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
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
    await expect(within(notes).getByText("2 účastníci mají dietní poznámku")).toBeVisible()
    // The row opens the registration on Potřeby, and its category comes from that registration.
    const open = within(notes).getByRole("link", { name: /Eliška Svobodová/ })
    await expect(open).toHaveAttribute(
      "href",
      expect.stringMatching(/\/registrations\/[^?#]+#strava$/),
    )
    const row = open.closest("tr")!
    await expect(await within(row).findByText("VEG + BLK")).toBeVisible()
    await expect(within(row).getByText("Alergie na ořechy, stopy nevadí.")).toBeVisible()
    const table = canvas.getByRole("region", { name: "Tabulka stravování po dnech" })
    await expect(notes.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      table.getBoundingClientRect().bottom,
    )
  },
}

const notesBelow = async (canvas: StoryContext["canvas"]) => {
  const table = await canvas.findByRole(
    "region",
    { name: "Tabulka stravování po dnech" },
    { timeout: 5000 },
  )
  const notes = canvas.getByRole("region", { name: "Poznámky ke stravě" })
  const overview = canvas.getByRole("region", { name: "Denní počty strávníků" })
  const printButton = within(overview).getByRole("button", { name: "Vytisknout" })
  // Notes sit below the counts and legend.
  await expect(notes.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    table.getBoundingClientRect().bottom,
  )
  await expect(
    Math.abs(overview.getBoundingClientRect().right - printButton.getBoundingClientRect().right),
  ).toBeLessThan(2)
  await expect(table.getBoundingClientRect().width).toBeLessThanOrEqual(overview.clientWidth)
  await expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth)
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  return { table, notes, overview }
}

/** At 1440 px the term panel, toolbar and notes use the workspace width. */
export const WideDesktop: Story = {
  globals: { viewport: { value: "organizer1440", isRotated: false } },
  play: async ({ canvas }) => {
    const { table, notes, overview } = await notesBelow(canvas)
    const panel = table.closest("[role=tabpanel]")!
    await expect(panel.clientWidth).toBeGreaterThan(1200)
    await expect(Math.abs(panel.clientWidth - overview.clientWidth)).toBe(48)
    await expect(notes.clientWidth).toBeGreaterThan(1000)
  },
}

/** At 1920 px counts and notes continue to span the organizer workspace. */
export const WidestDesktop: Story = {
  globals: { viewport: { value: "organizer1920", isRotated: false } },
  play: async ({ canvas }) => {
    const { table, notes, overview } = await notesBelow(canvas)
    const panel = table.closest("[role=tabpanel]")!
    await expect(panel.clientWidth).toBeGreaterThan(1600)
    await expect(Math.abs(panel.clientWidth - overview.clientWidth)).toBe(48)
    await expect(notes.clientWidth).toBeGreaterThan(1500)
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
    // The term panel and toolbar keep the full width when notes are absent.
    const panel = table.closest("[role=tabpanel]")!
    const overview = canvas.getByRole("region", { name: "Denní počty strávníků" })
    await expect(panel.clientWidth).toBeGreaterThan(1200)
    await expect(Math.abs(panel.clientWidth - overview.clientWidth)).toBe(48)
  },
}

/** Many and long notes stay with their person and their link, and scroll with the page. */
export const ManyNotes: Story = {
  globals: AT_1920,
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_MANY_NOTES]))
  },
  play: async ({ canvas }) => {
    const { notes } = await notesBelow(canvas)
    const item = within(
      within(notes)
        .getByText(/Bohumila-Alexandra/)
        .closest("tr")!,
    )
    await expect(item.getByText(/křížové kontaminace/)).toBeVisible()
    await expect(item.getByRole("link")).toHaveAttribute("href", expect.stringContaining("#strava"))
    await expect(within(notes).getAllByRole("row")).toHaveLength(9)
  },
}

/** The other term is chosen in the URL, and keeps its own counts. */
export const OtherTerm: Story = {
  play: async ({ canvas }) => {
    await canvas.findByRole("region", { name: "Tabulka stravování po dnech" }, { timeout: 5000 })
    await userEvent.click(canvas.getByRole("tab", { name: "Turnus 2" }))
    await showsText("V termínu zatím nejsou potvrzení účastníci")
    await expect(canvas.getByRole("link", { name: "Přejít na přihlášky" })).toBeVisible()
    // Nothing to export or print without confirmed participants.
    await expect(canvas.queryByRole("button", { name: "Exportovat CSV" })).toBeNull()
    await expect(canvas.queryByRole("button", { name: "Vytisknout" })).toBeNull()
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
    const summaryHeader = summary.querySelector("header")!
    await expect(
      within(summaryHeader).getByText(/Turnus 1 · 4\. 7\. – 17\. 7\. 2027/),
    ).toBeInTheDocument()
    const tableHeader = summary.querySelector('thead th[scope="colgroup"]')!
    await expect(tableHeader).toHaveTextContent(/Turnus 1 · 4\. 7\. – 17\. 7\. 2027/)
    await expect(within(summary).getByText(/Vytvořeno/)).toBeInTheDocument()
    await expect(
      within(summary).getByRole("list", { name: "Legenda zkratek", hidden: true }),
    ).toBeInTheDocument()
    await expect(
      within(summary).getByRole("columnheader", { name: /VEG \+ BLK/, hidden: true }),
    ).toBeInTheDocument()
    await expect(within(summary).queryByText(/Svobodová|ořechy/)).not.toBeInTheDocument()
    // Hidden on screen; only shown by the browser when printing.
    await expect(summary).not.toBeVisible()
  },
}

/** The widest valid category set is printed in complete groups with repeated context. */
export const WideDietPrintGroups: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...mealHandlers.overview([MEAL_OVERVIEW_ALL_CATEGORIES]))
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("region", { name: "Tabulka stravování po dnech" })
    const summaries = canvas.getAllByLabelText("Souhrn stravování pro kuchyň", {
      selector: "article",
    })
    await expect(summaries).toHaveLength(4)
    for (const [index, summary] of summaries.entries()) {
      const table = summary.querySelector("table")!
      await expect(table.querySelectorAll("thead th")).toHaveLength(index === 3 ? 4 : 8)
      await expect(
        within(summary).getByRole("heading", { name: /Denní počty strávníků/, hidden: true }),
      ).toHaveTextContent(`skupina ${index + 1} z 4`)
      const summaryHeader = summary.querySelector("header")!
      await expect(
        within(summaryHeader).getByText(/Turnus 1 · 4\. 7\. – 17\. 7\. 2027/),
      ).toBeInTheDocument()
      const tableHeader = table.querySelector('thead th[scope="colgroup"]')!
      await expect(tableHeader).toHaveTextContent(/Turnus 1 · 4\. 7\. – 17\. 7\. 2027/)
      await expect(within(summary).getByText(/Vytvořeno/)).toBeInTheDocument()
      await expect(within(summary).queryByText(/Svobodová|ořechy/)).not.toBeInTheDocument()
      await expect(summary).not.toBeVisible()
    }
  },
}

/** Captures the generated file instead of saving it; `failures` first exports throw. */
const captureDownloads = (failures = 0) => {
  const files: { name: string; blob: Blob }[] = []
  let remaining = failures
  const createUrl = spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    if (remaining > 0) {
      remaining -= 1
      throw new Error("Blob URL unavailable")
    }
    files.push({ name: "", blob: blob as Blob })
    return "blob:meals-csv"
  })
  const revokeUrl = spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined)
  const click = spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    files.at(-1)!.name = this.download
  })
  return {
    files,
    restore: () => {
      createUrl.mockRestore()
      revokeUrl.mockRestore()
      click.mockRestore()
      toast.dismiss()
    },
  }
}

/** Exportovat CSV saves the shown counts for the selected event and term, without names or notes. */
export const ExportCsv: Story = {
  play: async ({ canvas }) => {
    const downloads = captureDownloads()
    try {
      const overview = await canvas.findByRole(
        "region",
        { name: "Denní počty strávníků" },
        { timeout: 5000 },
      )
      await within(overview).findByRole("region", { name: "Tabulka stravování po dnech" })
      const exportButton = within(overview).getByRole("button", { name: "Exportovat CSV" })
      // Beside the print, which stays the one primary action at the end.
      await expect(
        exportButton.compareDocumentPosition(
          within(overview).getByRole("button", { name: "Vytisknout" }),
        ),
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

      await userEvent.click(exportButton)

      await expect(downloads.files).toHaveLength(1)
      const [file] = downloads.files
      await expect(file!.name).toBe(
        "stravovani-letni-tabor-modra-hora-2027-turnus-1-2027-07-04.csv",
      )
      await expect(file!.blob.type).toBe("text/csv;charset=utf-8")
      const csv = await file!.blob.text()
      const [header, firstDay] = csv.replace(/^\uFEFF/, "").split("\r\n")
      await expect(header).toBe(
        "Akce;Termín;Datum;Základní strava;Vegetariánská;Veganská;Bezlepková;" +
          "Vegetariánská + Bezlaktózová;Celkem osob",
      )
      await expect(firstDay).toBe("Letní tábor Modrá Hora 2027;Turnus 1;2027-07-04;14;5;1;2;2;24")
      await expect(csv).not.toMatch(/Svobodová|ořechy/)
      await showsText(/se stahuje/)
    } finally {
      downloads.restore()
    }
  },
}

/** A failed export says so instead of confirming, and can be tried again. */
export const ExportCsvFailed: Story = {
  play: async ({ canvas }) => {
    const downloads = captureDownloads(1)
    try {
      await userEvent.click(
        await canvas.findByRole("button", { name: "Exportovat CSV" }, { timeout: 5000 }),
      )
      await showsText("CSV se nepodařilo vytvořit.")
      await expect(screen.queryByText(/se stahuje/)).toBeNull()
      await expect(downloads.files).toHaveLength(0)

      await userEvent.click(await screen.findByRole("button", { name: "Zkusit znovu" }))
      await showsText(/se stahuje/)
      await expect(downloads.files).toHaveLength(1)
    } finally {
      downloads.restore()
    }
  },
}

/** While another term loads, the previous term's counts can't be exported or printed. */
export const ExportWhileSwitching: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(MEALS), async ({ params }) => {
        if (params.termId === MEAL_OVERVIEW.termId) return HttpResponse.json(MEAL_OVERVIEW)
        await delay("infinite")
        return HttpResponse.json({})
      }),
    )
  },
  play: async ({ canvas }) => {
    const exportButton = await canvas.findByRole(
      "button",
      { name: "Exportovat CSV" },
      { timeout: 5000 },
    )
    await expect(exportButton).toBeEnabled()
    await userEvent.click(canvas.getByRole("tab", { name: "Turnus 2" }))
    await waitFor(() => expect(exportButton).toBeDisabled())
    await expect(canvas.getByRole("button", { name: "Vytisknout" })).toBeDisabled()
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
    await expect(canvas.queryByRole("button", { name: "Exportovat CSV" })).toBeNull()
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

/** On a phone the same table stays available in its own keyboard-focusable scroll region. */
export const MobileDays: Story = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  play: async ({ canvas }) => {
    const table = await canvas.findByRole(
      "region",
      { name: "Tabulka stravování po dnech" },
      { timeout: 5000 },
    )
    await expect(within(table).getByText("ne 4. 7. 2027")).toBeVisible()
    await expect(within(table).getAllByRole("row")).toHaveLength(15)
    await expect(within(table).getByRole("columnheader", { name: /Celkem osob/ })).toBeVisible()
    await expect(table.scrollWidth).toBeGreaterThan(table.clientWidth)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    // The notes stack too, so the line that opens the registration is in reach.
    const open = canvas.getByRole("link", { name: /Eliška Svobodová/ })
    await expect(open).toBeVisible()
    await expect(open.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth)
  },
}

/**
 * In Free the meal counts are locked in their place. The dialog changes no
 * plan, closes by keyboard back to its button, and „Vybrat tarif“ leads to
 * Tarif a platby with the way back to Stravování.
 */
export const Free: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...planHandlers.event(FREE_PLAN), ...planHandlers.free())
  },
  play: async ({ canvas }) => {
    await showsText("Výstupy pro kuchyň jsou součástí Premium")
    await expect(canvas.queryByText("Denní počty strávníků")).toBeNull()
    await expect(canvas.queryByRole("button", { name: "Exportovat CSV" })).toBeNull()

    const unlock = canvas.getByRole("button", { name: "Odemknout Premium" })
    await userEvent.click(unlock)
    const dialog = await screen.findByRole("dialog", {
      name: "Výstupy pro kuchyň jsou součástí Premium",
    })
    // The dialog fades in.
    await waitFor(() => expect(within(dialog).getByText("Návrhy pokojů")).toBeVisible())
    await expect(within(dialog).getByText("Ekonomika a výdaje")).toBeVisible()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await waitFor(() => expect(unlock).toHaveFocus())

    await userEvent.click(unlock)
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Teď ne" }),
    )
    await waitFor(() => expect(unlock).toHaveFocus())
    await showsText("Výstupy pro kuchyň jsou součástí Premium")

    await userEvent.click(unlock)
    const choose = within(await screen.findByRole("dialog")).getByRole("link", {
      name: "Vybrat tarif",
    })
    await expect(choose).toHaveAttribute("href", expect.stringContaining("section=meals"))
    await userEvent.click(choose)
    await showsHeading("Nastavení organizace")({ canvas })
    await expect(await canvas.findByRole("link", { name: "Zpět na Stravování" })).toBeVisible()
  },
}

/** A plan that fails to load is neither Free nor Premium: it says so and offers a retry. */
export const PlanLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", PLAN))
  },
  play: async ({ canvas }) => {
    await showsText("Tarif akce se nepodařilo načíst")
    await expect(canvas.getByRole("button", { name: "Zkusit znovu" })).toBeVisible()
    await expect(canvas.queryByText("Výstupy pro kuchyň jsou součástí Premium")).toBeNull()
  },
}
