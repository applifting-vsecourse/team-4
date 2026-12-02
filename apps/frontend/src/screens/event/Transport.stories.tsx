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
    await expect(rows[1]).toHaveTextContent("Dvořáková Eliška+420 601 234 501Přistoupí v Brně")
    await expect(canvas.getByText("Bez volby (starší přihlášky)")).toBeVisible()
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

/** The counts beside the list, the term under the journey, names opening the registration. */
async function countsBesideTheList(canvas: Canvas, isBeside: boolean) {
  await showsHeading("Cesta tam · 4. 7. 2027")({ canvas })
  const journey = within(canvas.getByRole("region", { name: "Cesta tam · 4. 7. 2027" }))
  await expect(
    journey.getByText("1. turnus – pokračovací s delším názvem · 4. 7. – 17. 7. 2027"),
  ).toBeVisible()
  const table = canvas.getByRole("region", { name: "Cestující společnou dopravou" })
  const counts = canvas.getByText("Společná doprava").closest<HTMLElement>('[data-slot="card"]')!
  const [list, card] = [table.getBoundingClientRect(), counts.getBoundingClientRect()]
  await expect(isBeside ? card.right <= list.left : card.bottom <= list.top).toBe(true)
  const name = within(table).getByRole("link", { name: "Procházková-Dvořáková Marie-Kristýna" })
  await expect(name).toHaveAttribute("href", expect.stringContaining("/registrations/"))
  // Every column is in view without scrolling the table.
  await expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth)
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
}

/** 1024 px: the counts beside the list, long names and notes wrap (S5-T07-4). */
export const LongContentAt1024: Story = {
  globals: AT_1024,
  beforeEach: ({ msw }) => {
    msw.use(...transportHandlers.overview(LONG_TRANSPORT))
  },
  play: async ({ canvas }) => {
    await expect(window.innerWidth).toBe(1024)
    await countsBesideTheList(canvas, true)
  },
}

/** 1440 px in the dark theme. */
export const LongContentAt1440Dark: Story = {
  globals: { ...AT_1440, theme: "dark" },
  beforeEach: ({ msw }) => {
    msw.use(...transportHandlers.overview(LONG_TRANSPORT))
  },
  play: async ({ canvas }) => {
    await countsBesideTheList(canvas, true)
    await expect(document.documentElement.classList.contains("dark")).toBe(true)
  },
}

/** 1920 px: the list takes the added width. */
export const LongContentAt1920: Story = {
  globals: AT_1920,
  beforeEach: ({ msw }) => {
    msw.use(...transportHandlers.overview(LONG_TRANSPORT))
  },
  play: async ({ canvas }) => {
    await countsBesideTheList(canvas, true)
  },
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
    await showsText("Společnou dopravou tento den nikdo necestuje.")
    await expect(canvas.getByText("Vlastní doprava")).toBeVisible()
    await expect(canvas.queryByText("Na konci termínu nikdo neodjíždí")).not.toBeInTheDocument()
    await expect(
      canvas.queryByRole("button", { name: "Vytisknout seznam" }),
    ).not.toBeInTheDocument()
  },
}
