import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { eventUrl, organizerBackend, screenMeta } from "@/screens/screenMeta"
import { ScreenPreview } from "@/screens/ScreenPreview"

import "./accommodation-tabs-preview.css"
import "./attached-tabs-preview.css"

type Concept = "attached" | "workspace" | "inline"

function AccommodationTabsPreview({ url, concept }: { url: string; concept: Concept }) {
  return (
    <div
      data-rooms-tab-concept={concept}
      data-attached-tabs-preview={concept === "attached" ? "" : undefined}
    >
      <ScreenPreview url={url} />
    </div>
  )
}

const meta = {
  ...screenMeta,
  title: "Not implemented/Accommodation tabs",
  component: AccommodationTabsPreview,
  args: { url: eventUrl("/rooms"), concept: "attached" },
  argTypes: { url: { control: false }, concept: { control: false } },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
  play: async ({ canvas, userEvent }) => {
    const tablist = within(await canvas.findByRole("tablist", { name: "Ubytování" }))
    const occupancy = tablist.getByRole("tab", { name: "Obsazenost" })
    const split = tablist.getByRole("tab", { name: "Rozdělení" })
    const rooms = tablist.getByRole("tab", { name: "Pokoje a kapacity" })
    const tabSizes = () => [occupancy, split, rooms].map((tab) => tab.offsetWidth)
    await document.fonts.ready
    const initialSizes = tabSizes()

    await expect(occupancy).toHaveAttribute("aria-selected", "true")
    occupancy.focus()
    await userEvent.keyboard("{ArrowRight}")
    await expect(await canvas.findByRole("tabpanel", { name: "Rozdělení" })).toBeVisible()
    await userEvent.click(rooms)
    await expect(await canvas.findByRole("tabpanel", { name: "Pokoje a kapacity" })).toBeVisible()
    await expect(tabSizes()).toEqual(initialSizes)
    await userEvent.click(occupancy)
    await expect(canvas.getByRole("region", { name: "Obsazenost po termínech" })).toBeVisible()
  },
} satisfies Meta<typeof AccommodationTabsPreview>

export default meta
type Story = StoryObj<typeof meta>

/** The active tab and its panel share one surface, like a folder. */
export const AttachedTabs: Story = {}

/** A selection control sits in the toolbar of a single framed workspace. */
export const WorkspacePanel: Story = {
  args: { concept: "workspace" },
}

/** Move the tabs next to the title to give dense content more vertical space. */
export const InlineHeader: Story = {
  args: { concept: "inline" },
}
