import { expect, test } from "@playwright/test"

import { newParticipant, register, setUpEvent, type TermSpec } from "./support/api"
import { closeDb } from "./support/db"
import { definition } from "./support/ui"

// Organizer detail: payment links open the stay tab, contact has its own
// details tab, and recording a payment updates the balance in place.

const terms: TermSpec[] = [
  { label: "Turnus", startDate: "2027-08-01", endDate: "2027-08-07", priceMinor: 100000 },
]
const rooms = [{ label: "Chatka", baseBeds: 2, terms: [0] }]

test.afterAll(closeDb)

test("tabbed detail preserves deep links, navigation and payment recording", async ({ page }) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  const jana = newParticipant("Jana")
  const registration = await register(page.request, event.publicId, jana, event.termIds)
  const detail = `/organizations/${event.organizationId}/events/${event.eventId}/registrations/${registration.id}`

  await page.goto(`${detail}#platby`)
  await expect(page.getByRole("tab", { name: "Platby" })).toHaveAttribute("aria-selected", "true")
  await page.getByRole("tab", { name: "Údaje přihlášky" }).click()
  await expect(page).toHaveURL(/\?tab=details$/)
  const contact = page.getByRole("region", { name: "Kontakt" })
  await expect(contact.getByRole("link", { name: jana.email })).toHaveAttribute(
    "href",
    `mailto:${jana.email}`,
  )
  await page.reload()
  await expect(page.getByRole("tab", { name: "Údaje přihlášky" })).toHaveAttribute(
    "aria-selected",
    "true",
  )
  await page.getByRole("tab", { name: "Historie" }).click()
  await page.goBack()
  await expect(contact).toBeVisible()
  await page.goBack()
  await expect(page.getByRole("tab", { name: "Platby" })).toHaveAttribute("aria-selected", "true")
  const aside = page.getByRole("region", { name: "Platby" })
  await expect(page.locator("#platby")).toBeInViewport()

  await aside.getByRole("button", { name: "Zaznamenat platbu" }).click()
  const dialog = page.getByRole("dialog", { name: "Zaznamenat platbu" })
  await dialog.getByLabel("Přijatá částka (Kč)").fill("400")
  await dialog.getByRole("button", { name: "Uložit platbu" }).click()
  await expect(dialog).toBeHidden()
  // Nothing is confirmed yet, so the whole payment is an overpayment.
  await expect(definition(aside, "Přeplatek")).toHaveText("400 Kč")
})
