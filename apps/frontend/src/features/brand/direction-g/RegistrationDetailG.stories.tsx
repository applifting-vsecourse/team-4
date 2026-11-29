import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { RegistrationDetailG } from "@/features/brand/direction-g/RegistrationDetailG"
import { withDirection } from "@/features/brand/withDirection"

const meta = {
  title: "Brand/Směr G/Detail přihlášky",
  component: RegistrationDetailG,
  decorators: [withDirection("g")],
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "desktop", isRotated: false } },
} satisfies Meta<typeof RegistrationDetailG>

export default meta

type Story = StoryObj<typeof meta>

/** A registration with two terms in two states and a partial payment, opened from the list. */
export const Výchozí: Story = {
  play: async ({ canvas }) => {
    // The breadcrumb starts inside the event: the organization and the event are in the top bar.
    const breadcrumb = canvas.getByRole("navigation", { name: "breadcrumb" })
    await expect(within(breadcrumb).getByRole("link", { name: "Přihlášky" })).toBeVisible()
    await expect(within(breadcrumb).getByText("Jakub Dvořák")).toHaveAttribute(
      "aria-current",
      "page",
    )
  },
}

/** The narrowest organizer screen, 1024 px. */
export const Šířka1024: Story = {
  name: "1024 px",
  globals: { viewport: { value: "organizer1024", isRotated: false } },
}
