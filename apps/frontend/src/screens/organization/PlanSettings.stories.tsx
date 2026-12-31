import type { Meta, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { apiUrl, failOn } from "@/screens/msw"
import {
  AT_1024,
  fitsTheWindow,
  organizerBackend,
  screenMeta,
  showsHeading,
} from "@/screens/screenMeta"
import { openDialog, showsText } from "@/screens/steps"

import { OPEN_EVENT } from "@/features/events/fixtures/events"
import { ORGANIZATION } from "@/features/organizations/fixtures/organizations"
import { planHandlers } from "@/features/plans/fixtures/handlers"
import { FREE_PLAN } from "@/features/plans/fixtures/plans"

const SETTINGS = `/organizations/${ORGANIZATION.id}/settings`
const PLAN = "/organizations/:organizationId/plan"

const meta = {
  title: "Screens/Organization/PlanSettings",
  ...screenMeta,
  args: { url: SETTINGS },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend(), ...planHandlers.free())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

/** Free: both plans, each with its price and the period it would add. */
export const Free: Story = {
  play: async ({ canvas }) => {
    await showsHeading("Nastavení organizace")({ canvas })
    await expect(await canvas.findByRole("tab", { name: "Tarif a platby" })).toBeVisible()
    await showsText("Free")
    await expect(canvas.getByRole("button", { name: "Vybrat měsíční předplatné" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Vybrat roční předplatné" })).toBeVisible()
    await showsText(/133,25 Kč měsíčně/)
    await expect(canvas.getByRole("heading", { name: "Využití Free" })).toBeVisible()
    await showsText("1 ze 3")
    await showsText("nejvýše 25 v každé akci")
    await expect(canvas.getByRole("link", { name: "Nastavení" })).toHaveAttribute(
      "aria-current",
      "page",
    )
  },
}

/** The summary names the organization, features, price and period; closing it changes nothing. */
export const SummaryClosedWithoutChange: Story = {
  play: async ({ canvas }) => {
    const trigger = await canvas.findByRole("button", { name: "Vybrat roční předplatné" })
    const dialog = await openDialog(canvas, "Vybrat roční předplatné", "Souhrn předplatného")
    await expect(within(dialog).getByText(ORGANIZATION.name)).toBeVisible()
    await expect(within(dialog).getByText("Premium ročně")).toBeVisible()
    await expect(within(dialog).getByText(/Návrhy pokojů, Dopravní seznamy a tisk/)).toBeVisible()
    await expect(within(dialog).getByText("1 599 Kč")).toBeVisible()
    await expect(within(dialog).getByText(/Od zaplacení do/)).toBeVisible()
    await expect(within(dialog).getByText("Testovací provoz: peníze se nestrhávají.")).toBeVisible()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await expect(trigger).toHaveFocus()
    await showsText("Free")
  },
}

/** Confirming the summary goes to the test payment; paying activates Premium. */
export const ActivateYearly: Story = {
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Vybrat roční předplatné", "Souhrn předplatného")
    await userEvent.click(within(dialog).getByRole("button", { name: "Pokračovat k platbě" }))
    await showsHeading("Testovací platba")({ canvas })
    await userEvent.click(await canvas.findByRole("button", { name: /^Zaplatit 1\s599\sKč$/ }))
    await showsText("Předplatné je aktivní")
    await expect(canvas.getByRole("link", { name: "Zpět na Tarif a platby" })).toBeVisible()
  },
}

/** A running subscription: its end, where a renewal would end, and only the renewal. */
export const Premium: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...planHandlers.premium())
  },
  play: async ({ canvas }) => {
    await showsText("Premium měsíčně")
    await showsText("Po obnovení platí do")
    await expect(await canvas.findByRole("button", { name: "Obnovit předplatné" })).toBeVisible()
    await expect(canvas.queryByRole("button", { name: /Vybrat/ })).toBeNull()
    await expect(canvas.queryByRole("heading", { name: "Předplatné Premium" })).toBeNull()
    await expect(canvas.queryByRole("heading", { name: "Využití Free" })).toBeNull()
  },
}

/** A new organization has used none of its Free events. */
export const FreeUnused: Story = {
  beforeEach: ({ msw }) => {
    msw.use(http.get(apiUrl(PLAN), () => HttpResponse.json({ ...FREE_PLAN, usage: { events: 0 } })))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Využití Free" })).toBeVisible()
    await showsText("0 ze 3")
    await showsText(/Počítá se každá vytvořená akce včetně konceptu/)
  },
}

/** All three Free events are used: the limit does not come back, Premium is the way on. */
export const FreeEventsUsedUp: Story = {
  beforeEach: ({ msw }) => {
    msw.use(http.get(apiUrl(PLAN), () => HttpResponse.json({ ...FREE_PLAN, usage: { events: 3 } })))
  },
  play: async ({ canvas }) => {
    await showsText("3 ze 3")
    await showsText(/Limit akcí je vyčerpaný a neobnovuje se/)
    await expect(canvas.getByRole("button", { name: "Vybrat roční předplatné" })).toBeVisible()
  },
}

/** A plan changed meanwhile: the summary says so and stays open. */
export const PlanChangedMeanwhile: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", `${PLAN}/purchases`, 409, {
        code: "plan_change_unavailable",
        message: "Obnovit lze jen stávající tarif. Načtěte nastavení tarifu znovu.",
      }),
    )
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Vybrat roční předplatné", "Souhrn předplatného")
    await userEvent.click(within(dialog).getByRole("button", { name: "Pokračovat k platbě" }))
    await expect(await within(dialog).findByText(/Obnovit lze jen stávající tarif/)).toBeVisible()
  },
}

/** Sent from a locked feature of an event: the way back to its section. */
export const FromEventSection: Story = {
  args: { url: `${SETTINGS}?eventId=${OPEN_EVENT.id}&section=rooms` },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "Zpět na Ubytování" })).toHaveAttribute(
      "href",
      `/organizations/${ORGANIZATION.id}/events/${OPEN_EVENT.id}/rooms`,
    )
  },
}

/** A failed read of the plan is a failed load, never Free. */
export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", PLAN))
  },
  play: async ({ canvas }) => {
    await showsText("Tarif se nepodařilo načíst")
    await expect(canvas.queryByText("Free")).toBeNull()
  },
}

/** Another organizer's or a removed organization. */
export const OrganizationUnavailable: Story = {
  args: { url: "/organizations/0190c0de-0000-7000-8000-000000000299/settings" },
  play: () => showsText("Záznam není dostupný"),
}

/** Nothing is clipped at the narrowest organizer width. */
export const At1024: Story = {
  globals: AT_1024,
  play: async ({ canvas }) => {
    await showsHeading("Nastavení organizace")({ canvas })
    await fitsTheWindow()
  },
}
