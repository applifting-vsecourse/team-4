import type { Meta, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { toast } from "sonner"
import { expect, spyOn, userEvent, waitFor, within } from "storybook/test"

import { apiError, apiUrl, failOn, neverAnswer } from "@/screens/msw"
import {
  AT_1024,
  AT_1440,
  AT_1920,
  eventUrl,
  organizerBackend,
  screenMeta,
  showsHeading,
} from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { planHandlers } from "@/features/plans/fixtures/handlers"
import { FREE_PLAN } from "@/features/plans/fixtures/plans"
import { transportHandlers } from "@/features/transport/fixtures/handlers"
import { EVENT_TRANSPORT, LONG_TRANSPORT } from "@/features/transport/fixtures/transport"

const TRANSPORT = "/organizations/:organizationId/events/:eventId/transport"
const BOARDING_PATH = `${TRANSPORT}/terms/:termId/:direction/travellers/:registrationId/boarding`

const meta = {
  title: "Screens/Event/Transport",
  ...screenMeta,
  args: { url: eventUrl("/transport") },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend(), ...transportHandlers.boarding())
    return () => {
      toast.dismiss()
    }
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

/** From the event's management, Doprava opens the journey there of the first term. */
export const OpenFromEvent: Story = {
  args: { url: eventUrl() },
  play: async ({ canvas }) => {
    const navigation = await canvas.findByRole(
      "navigation",
      { name: "Navigace organizace a akce" },
      { timeout: 5000 },
    )
    await userEvent.click(within(navigation).getByRole("link", { name: "Doprava" }))
    await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
    await expect(within(navigation).getByRole("link", { name: "Doprava" })).toHaveAttribute(
      "aria-current",
      "page",
    )
  },
}

/** The counts and the shared travellers with phones and notes, by surname (S5-03). */
export const JourneyThere: Story = {
  play: async ({ canvas }) => {
    await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
    const table = within(canvas.getByRole("region", { name: "Cestující společnou dopravou" }))
    const rows = table.getAllByRole("row")
    await expect(rows).toHaveLength(4)
    await expect(rows[1]).toHaveTextContent("Eliška Dvořáková+420 601 234 501Přistoupí v Brně")
    await expect(table.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Nastoupil",
      "Cestující společnou dopravou",
      "Telefon",
      "Poznámka",
    ])
    await expect(table.getByRole("checkbox", { name: "Nastoupil – Anna Nováková" })).toBeChecked()
    await expect(
      table.getByRole("checkbox", { name: "Nastoupil – Eliška Dvořáková" }),
    ).not.toBeChecked()
    const summary = within(canvas.getByRole("region", { name: "Souhrn dopravy" }))
    await expect(summary.getByRole("article", { name: "Nastoupilo" })).toHaveTextContent("1/3")
    await expect(summary.getByText("Doprava neuvedena")).toBeVisible()
    // The counts only inform: no filters, no links.
    await expect(summary.queryByRole("button")).not.toBeInTheDocument()
    await expect(summary.queryByRole("link")).not.toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Vytisknout seznam" })).toBeVisible()
  },
}

/** The direction is in the URL, so a reload keeps it. */
export const JourneyBack: Story = {
  args: { url: eventUrl("/transport?direction=back") },
  play: async ({ canvas }) => {
    await showsHeading("Cesta zpět · 17. 7. 2027")({ canvas })
    await expect(canvas.getByRole("tab", { name: "Cesta zpět" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    const table = within(canvas.getByRole("region", { name: "Cestující společnou dopravou" }))
    await expect(table.getByText("Vystoupí v Pardubicích")).toBeVisible()
    // Anna boarded the bus there, not the one back.
    await expect(
      table.getByRole("checkbox", { name: "Nastoupil – Anna Nováková" }),
    ).not.toBeChecked()
    await expect(canvas.getByRole("article", { name: "Nastoupilo" })).toHaveTextContent("0/2")
  },
}

const boardingOf = (canvas: Canvas, name: string) =>
  within(canvas.getByRole("region", { name: "Cestující společnou dopravou" })).getByRole(
    "checkbox",
    { name: `Nastoupil – ${name}` },
  )

/** A tick never follows the row's link to the registration. */
async function stillOnTheList(canvas: Canvas) {
  // The registration detail would replace the page a moment after the click.
  await new Promise((resolve) => setTimeout(resolve, 500))
  await expect(canvas.getByRole("heading", { name: "Doprava", level: 1 })).toBeVisible()
  await expect(canvas.getByRole("region", { name: "Cestující společnou dopravou" })).toBeVisible()
}

/**
 * Ticking saves the mark and counts it, without opening the registration;
 * unticking takes it back.
 */
export const TickBoarding: Story = {
  play: async ({ canvas }) => {
    await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
    const count = canvas.getByRole("article", { name: "Nastoupilo" })
    const tomas = boardingOf(canvas, "Tomáš Svoboda")
    await userEvent.click(tomas)
    await waitFor(() => expect(tomas).toBeChecked())
    await expect(count).toHaveTextContent("2/3")
    await stillOnTheList(canvas)

    await userEvent.click(boardingOf(canvas, "Anna Nováková"))
    await waitFor(() => expect(boardingOf(canvas, "Anna Nováková")).not.toBeChecked())
    await expect(count).toHaveTextContent("1/3")
  },
}

/** A failed save shows an error and keeps the box as saved; ticking again retries. */
export const BoardingSaveFailed: Story = {
  beforeEach: ({ msw }) => {
    let calls = 0
    msw.use(
      http.put(apiUrl(BOARDING_PATH), async ({ request }) => {
        calls += 1
        if (calls === 1) return apiError(500)
        const { isBoarded } = (await request.json()) as { isBoarded: boolean }
        return HttpResponse.json({ isBoarded })
      }),
    )
  },
  play: async ({ canvas }) => {
    await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
    const eliska = boardingOf(canvas, "Eliška Dvořáková")
    await userEvent.click(eliska)
    await showsText("Nástup se nepodařilo uložit. Zkuste to znovu.")
    await waitFor(() => expect(eliska).toBeEnabled())
    await expect(eliska).not.toBeChecked()
    await expect(eliska).toHaveAttribute("aria-invalid", "true")
    await expect(canvas.getByRole("article", { name: "Nastoupilo" })).toHaveTextContent("1/3")

    await userEvent.click(eliska)
    await waitFor(() => expect(eliska).toBeChecked())
    await expect(eliska).not.toHaveAttribute("aria-invalid")
    await expect(canvas.getByRole("article", { name: "Nastoupilo" })).toHaveTextContent("2/3")
  },
}

/** Someone who left the list since it loaded cannot be marked; the list reloads. */
export const BoardingLeftTheList: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("put", BOARDING_PATH, 409, {
        code: "transport_traveller_not_on_trip",
        message: "Nástup se neuložil: cestující už v seznamu této jízdy není.",
      }),
    )
  },
  play: async ({ canvas }) => {
    await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
    await userEvent.click(boardingOf(canvas, "Tomáš Svoboda"))
    await showsText("Nástup se neuložil: cestující už v seznamu této jízdy není.")
    await expect(boardingOf(canvas, "Tomáš Svoboda")).not.toBeChecked()
  },
}

/**
 * Printing loads the list again first, so the printout shows the marks other
 * organizers saved meanwhile, dated by that load.
 */
export const PrintReloadsFirst: Story = {
  beforeEach: ({ msw }) => {
    let loads = 0
    const later = {
      ...EVENT_TRANSPORT,
      terms: EVENT_TRANSPORT.terms.map((term, index) =>
        index === 0
          ? {
              ...term,
              there: {
                ...term.there,
                travellers: term.there.travellers.map((traveller) => ({
                  ...traveller,
                  isBoarded: true,
                })),
              },
            }
          : term,
      ),
    }
    msw.use(
      http.get(apiUrl(TRANSPORT), () => {
        loads += 1
        return HttpResponse.json(loads === 1 ? EVENT_TRANSPORT : later)
      }),
    )
  },
  play: async ({ canvas, canvasElement }) => {
    await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
    const sheet = canvasElement.querySelector<HTMLElement>("[data-transport-print-list]")!
    await expect(sheet).toHaveTextContent("nastoupilo: 1/3")
    // What the printer would get at the moment of printing.
    const printed: string[] = []
    const print = spyOn(window, "print").mockImplementation(() => {
      printed.push(sheet.textContent ?? "")
    })
    try {
      await userEvent.click(canvas.getByRole("button", { name: "Vytisknout seznam" }))
      await waitFor(() => expect(printed).toHaveLength(1))
      await expect(printed[0]).toContain("nastoupilo: 3/3")
    } finally {
      print.mockRestore()
    }
  },
}

/**
 * The printout keeps the journey and its people, the saved marks and an
 * empty box for the rest, and when it was made. It shows only in print.
 */
export const PrintList: Story = {
  play: async ({ canvas, canvasElement }) => {
    await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
    const print = canvasElement.querySelector<HTMLElement>("[data-transport-print-list]")!
    await expect(print).not.toBeVisible()
    const sheet = within(print)
    await expect(print).toHaveTextContent("Turnus 1 · 4. 7. – 17. 7. 2027")
    await expect(print).toHaveTextContent(
      "Cesta tam · 4. 7. 2027 · společná doprava: 3 · nastoupilo: 1/3",
    )
    await expect(print).toHaveTextContent(/Vytvořeno \d{1,2}\. \d{1,2}\. \d{4} \d{1,2}:\d{2}/)
    const rows = sheet.getAllByRole("row", { hidden: true })
    await expect(rows[1]).toHaveTextContent("Dvořáková Eliška+420 601 234 501Přistoupí v Brně")
    await expect(sheet.getByRole("img", { name: "Nastoupil", hidden: true })).toBeInTheDocument()
    await expect(sheet.getAllByRole("img", { name: "Nenastoupil", hidden: true })).toHaveLength(2)
  },
}

/** Nobody confirmed in the term: an empty state with the way to the registrations. */
export const NobodyTravels: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Turnus 2" }, { timeout: 5000 }))
    await showsText("Na začátek termínu nikdo nepřijíždí")
    await expect(canvas.getByRole("article", { name: "Nastoupilo" })).toHaveTextContent("0/0")
    await expect(canvas.getByRole("link", { name: "Přejít na přihlášky" })).toBeVisible()
    await expect(
      canvas.queryByRole("button", { name: "Vytisknout seznam" }),
    ).not.toBeInTheDocument()
  },
}

export const Loading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", TRANSPORT))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("status", { name: "Načítání dopravy" })).toBeVisible()
  },
}

export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", TRANSPORT))
  },
  play: async ({ canvas }) => {
    await showsText("Dopravu se nepodařilo načíst")
    await expect(canvas.queryByText("Na začátek termínu nikdo nepřijíždí")).not.toBeInTheDocument()
  },
}

/** At phone width the counts, the list and the boarding marks stay usable. */
export const Mobile: Story = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  play: async ({ canvas }) => {
    await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
    await expect(canvas.getByText("Společná doprava")).toBeVisible()
    await expect(canvas.getByRole("article", { name: "Nastoupilo" })).toHaveTextContent("1/3")
    const tomas = boardingOf(canvas, "Tomáš Svoboda")
    await expect(tomas).toBeVisible()
    await userEvent.click(tomas)
    await waitFor(() => expect(tomas).toBeChecked())
    await stillOnTheList(canvas)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
}

type Canvas = Parameters<NonNullable<Story["play"]>>[0]["canvas"]

const LONG_NAME = "Marie-Kristýna Procházková-Dvořáková"

/**
 * As in Platby: the counts in one compact row above the list, the list across
 * the full width, every row opening the registration, long content wrapping.
 */
async function summaryAboveTheList(canvas: Canvas, width: number) {
  await expect(window.innerWidth).toBe(width)
  await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
  const journey = within(canvas.getByRole("region", { name: "Cesta tam · 4. 7. 2027" }))
  await expect(
    journey.getByText("1. turnus – pokračovací s delším názvem · 4. 7. – 17. 7. 2027"),
  ).toBeVisible()
  const summary = canvas.getByRole("region", { name: "Souhrn dopravy" })
  const counts = within(summary)
    .getAllByRole("definition")
    .map((count) => count.getBoundingClientRect().top)
  await expect(counts).toHaveLength(4)
  await expect(new Set(counts).size).toBe(1)
  const table = canvas.getByRole("region", { name: "Cestující společnou dopravou" })
  const [list, box] = [table.getBoundingClientRect(), summary.getBoundingClientRect()]
  await expect(box.bottom).toBeLessThanOrEqual(list.top)
  await expect(Math.abs(list.width - box.width)).toBeLessThan(2)

  // The whole row but the boarding mark opens the registration; the keyboard
  // reaches it by the name.
  const row = within(table).getByText(LONG_NAME).closest("tr")!
  const name = within(row).getByRole("link", { name: `Přihláška ${LONG_NAME}` })
  await expect(name).toHaveAttribute("href", expect.stringContaining("/registrations/"))
  const [boarding, ...linked] = within(row).getAllByRole("cell")
  await expect(boarding!.querySelector("a")).toBeNull()
  await expect(within(boarding!).getByRole("checkbox")).toBeChecked()
  for (const cell of linked) {
    await expect(cell.querySelector("a")).toHaveAttribute("href", name.getAttribute("href"))
  }
  name.focus()
  await expect(name).toHaveFocus()

  // The long name, the foreign phone and the note fit without scrolling the table.
  await expect(within(row).getByText("+49 170 12 34567890")).toBeVisible()
  await expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth)
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
}

const longContent = (width: number): Pick<Story, "beforeEach" | "play"> => ({
  beforeEach: ({ msw }) => {
    msw.use(...transportHandlers.overview(LONG_TRANSPORT))
  },
  play: async ({ canvas }) => summaryAboveTheList(canvas, width),
})

/** 1024 px: long names, phones and notes wrap (S5-T07-4). */
export const LongContentAt1024: Story = { globals: AT_1024, ...longContent(1024) }

export const LongContentAt1024Dark: Story = {
  globals: { ...AT_1024, theme: "dark" },
  ...longContent(1024),
}

export const LongContentAt1440: Story = { globals: AT_1440, ...longContent(1440) }

export const LongContentAt1440Dark: Story = {
  globals: { ...AT_1440, theme: "dark" },
  ...longContent(1440),
}

/** 1920 px: the list takes the added width. */
export const LongContentAt1920: Story = { globals: AT_1920, ...longContent(1920) }

export const LongContentAt1920Dark: Story = {
  globals: { ...AT_1920, theme: "dark" },
  ...longContent(1920),
}

/** People travel back, none by the shared transport: unlike an empty journey, the counts stay. */
export const NobodyShared: Story = {
  args: { url: eventUrl("/transport?direction=back") },
  globals: AT_1440,
  beforeEach: ({ msw }) => {
    msw.use(...transportHandlers.overview(LONG_TRANSPORT))
  },
  play: async ({ canvas }) => {
    await showsHeading("Cesta zpět · 17. 7. 2027")({ canvas })
    await showsText("Společnou dopravou zatím nikdo nezvolil.")
    const summary = within(canvas.getByRole("region", { name: "Souhrn dopravy" }))
    await expect(summary.getByText("Vlastní doprava")).toBeVisible()
    await expect(summary.getByText("Doprava neuvedena")).toBeVisible()
    await expect(canvas.queryByText("Na konci termínu nikdo neodjíždí")).not.toBeInTheDocument()
    await expect(
      canvas.queryByRole("button", { name: "Vytisknout seznam" }),
    ).not.toBeInTheDocument()
  },
}

/** In Free the journeys and their print list are locked in place, without a request for them. */
export const Free: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...planHandlers.event(FREE_PLAN))
  },
  play: async ({ canvas }) => {
    await showsText("Dopravní seznamy a tisk jsou součástí Premium")
    await expect(canvas.getByRole("button", { name: "Odemknout Premium" })).toBeVisible()
    await expect(
      canvas.queryByRole("button", { name: "Vytisknout seznam" }),
    ).not.toBeInTheDocument()
  },
}
