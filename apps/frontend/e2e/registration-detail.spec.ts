import { expect, test } from "@playwright/test"

import { newParticipant, register, setUpEvent, type TermSpec } from "./support/api"
import { closeDb } from "./support/db"
import { definition } from "./support/ui"

// The organizer's registration detail on one page (S5-T03-2): the payment and
// the contact in the aside, a link to the payments lands on them, and a
// recorded payment updates the remaining amount in place.

const terms: TermSpec[] = [
  { label: "Turnus", startDate: "2027-08-01", endDate: "2027-08-07", priceMinor: 100000 },
]
const rooms = [{ label: "Chatka", baseBeds: 2, terms: [0] }]

test.afterAll(closeDb)

test("one page with the payment aside; a payment updates it", async ({ page }) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  const jana = newParticipant("Jana")
  const registration = await register(page.request, event.publicId, jana, event.termIds)
  const detail = `/organizations/${event.organizationId}/events/${event.eventId}/registrations/${registration.id}`

  await page.goto(`${detail}#platby`)
  await expect(page.getByRole("tab")).toHaveCount(0)
  const aside = page.getByRole("complementary", { name: "Platba a kontakt" })
  await expect(aside.getByRole("link", { name: jana.email })).toHaveAttribute(
    "href",
    `mailto:${jana.email}`,
  )
  await expect(page.locator("#platby")).toBeInViewport()

  await aside.getByRole("button", { name: "Zaznamenat platbu" }).click()
  const dialog = page.getByRole("dialog", { name: "Zaznamenat platbu" })
  await dialog.getByLabel("Přijatá částka (Kč)").fill("400")
  await dialog.getByRole("button", { name: "Uložit platbu" }).click()
  await expect(dialog).toBeHidden()
  // Nothing is confirmed yet, so the whole payment is an overpayment.
  await expect(definition(aside, "Přeplatek")).toHaveText("400 Kč")
})
