import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, screen, within } from "storybook/test"

import { RegistrationsG } from "@/features/brand/direction-g/RegistrationsG"
import { withDirection } from "@/features/brand/withDirection"

const meta = {
  title: "Brand/Směr G/Seznam přihlášek",
  component: RegistrationsG,
  decorators: [withDirection("g")],
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "desktop", isRotated: false } },
} satisfies Meta<typeof RegistrationsG>

export default meta

type Story = StoryObj<typeof meta>

/** Registrations grouped by term, with long names and every participation and payment state. */
export const Výchozí: Story = { args: { state: "ready" } }

/** The narrowest organizer screen, 1024 px. */
export const Šířka1024: Story = {
  name: "1024 px",
  args: { state: "ready" },
  globals: { viewport: { value: "organizer1024", isRotated: false } },
}

/** First load: filters stay, the table shows group and row skeletons. */
export const Načítání: Story = { args: { state: "loading" } }

/** Filters match nothing. */
export const PrázdnéVýsledky: Story = { name: "Prázdné výsledky", args: { state: "no-results" } }

/** An event without any registration yet. */
export const BezPřihlášek: Story = { name: "Bez přihlášek", args: { state: "empty" } }

/** The event switcher in the top bar, open: the other events of the organization and „Nová akce“. */
export const PřepínačAkce: Story = {
  name: "Přepínač akce",
  args: { state: "ready", openSwitcher: "event" },
  play: async () => {
    const menu = await screen.findByRole("menu")
    await expect(
      within(menu).getByRole("menuitemradio", { name: "Letní tábor Modrá Hora 2027" }),
    ).toHaveAttribute("aria-checked", "true")
  },
}

/** The organization switcher in the top bar, open. */
export const PřepínačOrganizace: Story = {
  name: "Přepínač organizace",
  args: { state: "ready", openSwitcher: "organization" },
  play: async () => {
    const menu = await screen.findByRole("menu")
    await expect(
      within(menu).getByRole("menuitemradio", { name: "Spolek Modrá Hora" }),
    ).toHaveAttribute("aria-checked", "true")
  },
}
