import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent } from "storybook/test"

import { failOn } from "@/screens/msw"
import { organizerBackend, screenMeta, showsHeading } from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { OPEN_EVENT } from "@/features/events/fixtures/events"
import { ORGANIZATION } from "@/features/organizations/fixtures/organizations"
import { planHandlers } from "@/features/plans/fixtures/handlers"
import {
  FAILED_PURCHASE,
  PENDING_PURCHASE,
  SUCCEEDED_PURCHASE,
  UNPAYABLE_PURCHASE,
} from "@/features/plans/fixtures/plans"

const purchaseUrl = (id: string, search = "") =>
  `/organizations/${ORGANIZATION.id}/settings/purchases/${id}${search}`

const meta = {
  title: "Screens/Organization/PlanPurchase",
  ...screenMeta,
  args: { url: purchaseUrl(PENDING_PURCHASE.id) },
  beforeEach: ({ msw }) => {
    msw.use(
      ...organizerBackend(),
      ...planHandlers.free(
        [PENDING_PURCHASE, SUCCEEDED_PURCHASE, FAILED_PURCHASE, UNPAYABLE_PURCHASE].map(
          (purchase, index) => ({ ...purchase, id: purchaseId(index) }),
        ),
      ),
    )
  },
} satisfies Meta<typeof screenMeta.component>

function purchaseId(index: number) {
  return `0190c0de-0000-7000-8000-00000000091${index}`
}

const [PENDING, SUCCEEDED, FAILED, UNPAYABLE] = [0, 1, 2, 3].map(purchaseId) as [
  string,
  string,
  string,
  string,
]

export default meta

type Story = StoryObj<typeof meta>

/** The test payment before its outcome: what is paid, and that nothing is charged. */
export const Pending: Story = {
  args: { url: purchaseUrl(PENDING) },
  play: async ({ canvas }) => {
    await showsHeading("Testovací platba")({ canvas })
    await showsText("Testovací provoz: peníze se nestrhávají.")
    await expect(canvas.getByRole("link", { name: "Tarif a platby" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Odmítnout platbu" })).toBeEnabled()
    await expect(canvas.getByRole("link", { name: "Zpět bez platby" })).toBeVisible()
  },
}

/** A refused payment keeps the plan and offers the same plan again. */
export const Refused: Story = {
  args: { url: purchaseUrl(PENDING) },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Odmítnout platbu" }))
    await showsText("Platba se nezdařila")
    await showsText("Tarif organizace zůstává beze změny.")
    await expect(canvas.getByRole("button", { name: "Zkusit znovu" })).toBeVisible()
  },
}

/** A lost response is answered by reading the result, not by paying again. */
export const LostResponse: Story = {
  args: { url: purchaseUrl(PENDING) },
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", "/organizations/:organizationId/plan/purchases/:purchaseId/payment"))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^Zaplatit 1\s599\sKč$/ }))
    await showsText("Výsledek platby se nepodařilo zjistit.")
    await expect(canvas.getByRole("button", { name: "Zjistit výsledek" })).toBeVisible()
  },
}

/** A stored success after a refresh, with the way back to the event's section. */
export const SucceededFromEvent: Story = {
  args: { url: purchaseUrl(SUCCEEDED, `?eventId=${OPEN_EVENT.id}&section=meals`) },
  play: async ({ canvas }) => {
    await showsText("Předplatné je aktivní")
    await expect(canvas.getByRole("link", { name: "Zpět na Stravování" })).toHaveAttribute(
      "href",
      `/organizations/${ORGANIZATION.id}/events/${OPEN_EVENT.id}/meals`,
    )
    await expect(canvas.queryByRole("button", { name: /Zaplatit/ })).toBeNull()
  },
}

/** A stored failure. */
export const Failed: Story = {
  args: { url: purchaseUrl(FAILED) },
  play: () => showsText("Platba se nezdařila"),
}

/** Another plan started meanwhile. */
export const NoLongerPayable: Story = {
  args: { url: purchaseUrl(UNPAYABLE) },
  play: () => showsText("Tento nákup už nelze dokončit"),
}

/** Another organization's or a missing purchase. */
export const PurchaseUnavailable: Story = {
  args: { url: purchaseUrl("0190c0de-0000-7000-8000-000000000999") },
  play: () => showsText("Záznam není dostupný"),
}
