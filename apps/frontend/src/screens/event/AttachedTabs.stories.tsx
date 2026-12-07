import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { eventUrl, organizerBackend, screenMeta } from "@/screens/screenMeta"
import { ScreenPreview } from "@/screens/ScreenPreview"

import { programmeHandlers } from "@/features/programme/fixtures/handlers"
import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import { makeOwnChange } from "@/features/registrations/fixtures/registrationChanges"

const meta = {
  ...screenMeta,
  title: "Screens/Event/Attached tabs across screens",
  component: ScreenPreview,
  args: { url: eventUrl("/rooms?tab=rooms") },
  argTypes: { url: { control: false } },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof ScreenPreview>

export default meta
type Story = StoryObj<typeof meta>

/** Page tabs attach to the workspace while term tabs stay visually secondary. */
export const Accommodation: Story = {
  play: async ({ canvas, userEvent }) => {
    const panel = await canvas.findByRole("tabpanel", { name: "Pokoje a kapacity" })
    const roomsTab = canvas.getByRole("tab", { name: "Pokoje a kapacity" })
    await expect(roomsTab).toHaveAttribute("data-state", "active")
    const defaultTabBorder = getComputedStyle(roomsTab).borderTopColor
    await expect(defaultTabBorder).not.toBe("rgba(0, 0, 0, 0)")
    roomsTab.focus()
    await expect(roomsTab).toHaveFocus()
    await expect(roomsTab.matches(":focus-visible")).toBe(true)
    await expect(getComputedStyle(roomsTab).borderTopColor).toBe(defaultTabBorder)
    roomsTab.blur()
    await expect(
      Math.abs(roomsTab.getBoundingClientRect().bottom - panel.getBoundingClientRect().top),
    ).toBeLessThanOrEqual(1)
    const occupancy = canvas.getByRole("tab", { name: "Obsazenost" })
    await expect(occupancy).toHaveAttribute("data-variant", "attached")
    await expect(occupancy).toHaveAttribute("data-state", "inactive")
    await document.fonts.ready
    const beforeHover = occupancy.getBoundingClientRect()
    await userEvent.hover(occupancy)
    await expect(occupancy.getBoundingClientRect().width).toBe(beforeHover.width)
    await expect(occupancy.getBoundingClientRect().height).toBe(beforeHover.height)
    await userEvent.unhover(occupancy)
    await userEvent.click(occupancy)
    await expect(occupancy).toHaveAttribute("aria-selected", "true")
    await new Promise((resolve) => window.setTimeout(resolve, 200))
    const panelBorder = getComputedStyle(panel).borderTopColor
    await expect(getComputedStyle(occupancy).borderTopColor).toBe(panelBorder)
    await userEvent.keyboard("{ArrowRight}")
    const splitTab = canvas.getByRole("tab", { name: "Rozdělení" })
    await expect(splitTab).toHaveFocus()
    await userEvent.click(roomsTab)
    await expect(occupancy).toHaveAttribute("data-state", "inactive")
    const occupancyTransitions = getComputedStyle(occupancy)
      .transitionProperty.split(",")
      .map((property) => property.trim())
    await expect(occupancyTransitions).not.toContain("border-color")
    const termList = within(panel).getByRole("tablist", { name: "Termín" })
    await expect(termList).toHaveAttribute("data-variant", "line")
    const terms = within(termList)
    await userEvent.click(terms.getByRole("tab", { name: "Turnus 2" }))
    await expect(terms.getByRole("tab", { name: "Turnus 2" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(roomsTab).toHaveAttribute("aria-selected", "true")
    await userEvent.click(terms.getByRole("tab", { name: "Turnus 1" }))
  },
}

/** The attached panel and nested selectors at the organizer's minimum width. */
export const AccommodationDark: Story = {
  ...Accommodation,
  globals: { theme: "dark", viewport: { value: "organizer1024", isRotated: false } },
}

/** A dense table and an approval count use the same tab treatment. */
export const Registrations: Story = {
  args: { url: eventUrl("/registrations") },
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.eventChangeRequests([makeOwnChange()]))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Ke schválení 1" })).toBeVisible()
    await expect(canvas.getByRole("heading", { name: "Přihlášky" })).toBeVisible()
    await expect(canvas.getByRole("tab", { name: "Seznam přihlášek" })).toBeVisible()
  },
}

/** The same frame holds forms and longer settings content. */
export const Settings: Story = {
  args: { url: eventUrl("/settings") },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Základní údaje" })).toBeVisible()
    await userEvent.click(canvas.getByRole("tab", { name: "Platby" }))
    await expect(await canvas.findByRole("heading", { name: "Platební údaje" })).toBeVisible()
    await userEvent.click(canvas.getByRole("tab", { name: "Akce" }))
  },
}

/** When the term is the page's only selector, it attaches to the schedule. */
export const Programme: Story = {
  args: { url: eventUrl("/programme") },
  globals: { theme: "dark", viewport: { value: "organizer1024", isRotated: false } },
  beforeEach: ({ msw }) => {
    msw.use(...programmeHandlers.organizer())
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: "Turnus 1", selected: true })).toBeVisible()
    await expect(await canvas.findByText("Společná večeře")).toBeVisible()
  },
}
