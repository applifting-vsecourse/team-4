import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"

import { failOn, neverAnswer } from "@/screens/msw"
import { eventUrl, organizerBackend, screenMeta, showsHeading } from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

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
