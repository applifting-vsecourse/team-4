import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"

import { failOn, neverAnswer } from "@/screens/msw"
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
import { LONG_TRANSPORT } from "@/features/transport/fixtures/transport"

const TRANSPORT = "/organizations/:organizationId/events/:eventId/transport"

const meta = {
  title: "Screens/Event/Transport",
  ...screenMeta,
  args: { url: eventUrl("/transport") },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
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
      "Cestující společnou dopravou",
      "Telefon",
      "Poznámka",
    ])
    const summary = within(canvas.getByRole("region", { name: "Souhrn dopravy" }))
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
  },
}

/** Nobody confirmed in the term: an empty state with the way to the registrations. */
export const NobodyTravels: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: "Turnus 2" }, { timeout: 5000 }))
    await showsText("Na začátek termínu nikdo nepřijíždí")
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

/** At phone width the counts and the list stay readable. */
export const Mobile: Story = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  play: async ({ canvas }) => {
    await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
    await expect(canvas.getByText("Společná doprava")).toBeVisible()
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
  await expect(counts).toHaveLength(3)
  await expect(new Set(counts).size).toBe(1)
  const table = canvas.getByRole("region", { name: "Cestující společnou dopravou" })
  const [list, box] = [table.getBoundingClientRect(), summary.getBoundingClientRect()]
  await expect(box.bottom).toBeLessThanOrEqual(list.top)
  await expect(Math.abs(list.width - box.width)).toBeLessThan(2)

  // The whole row opens the registration; the keyboard reaches it by the name.
  const row = within(table).getByText(LONG_NAME).closest("tr")!
  const name = within(row).getByRole("link", { name: `Přihláška ${LONG_NAME}` })
  await expect(name).toHaveAttribute("href", expect.stringContaining("/registrations/"))
  for (const cell of within(row).getAllByRole("cell").slice(1)) {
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
