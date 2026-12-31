import { expect, test } from "@playwright/test"

import {
  API_URL,
  newParticipant,
  recordPayment as recordApiPayment,
  register,
  setUpEvent,
  signUpOrganizer,
} from "./support/api"
import { decideTerms } from "./support/db"
import { definition } from "./support/ui"

// Refunds recorded by hand and paid expenses against income: one
// financial record shown consistently in the detail, Platby and Ekonomika.

const terms = [
  { label: "Turnus", startDate: "2027-08-01", endDate: "2027-08-07", priceMinor: 100000 },
]
const rooms = [{ label: "Chatka", baseBeds: 1, terms: [0] }]

test("a refund and an expense flow into the balance, Platby and the economic overview", async ({
  page,
  request,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms, isPremium: true })
  const anna = newParticipant("Anna")
  const registration = await register(request, event.publicId, anna, event.termIds)
  await decideTerms(registration.id, "confirmed")
  await recordApiPayment(page.request, event, registration.id, 100000)
  const base = `/organizations/${event.organizationId}/events/${event.eventId}`

  // The refund lowers what the registration has paid; the payment stays listed.
  await page.goto(`${base}/registrations/${registration.id}#platby`)
  await page.getByRole("button", { name: "Zaznamenat vratku" }).click()
  const refundDialog = page.getByRole("dialog", { name: "Zaznamenat vratku" })
  await refundDialog.getByLabel("Vrácená částka (Kč)").fill("300")
  await refundDialog.getByRole("button", { name: "Uložit vratku" }).click()
  await expect(refundDialog).toBeHidden()
  await expect(
    page.getByRole("region", { name: "Tabulka vratek" }).getByText("300 Kč"),
  ).toBeVisible()
  await expect(
    page.getByRole("region", { name: "Tabulka přijatých plateb" }).getByText("1 000 Kč"),
  ).toBeVisible()
  await expect(definition(page, "Zbývá zaplatit")).toHaveText("300 Kč")

  // More than the payments still hold is refused and nothing is saved.
  await page.getByRole("button", { name: "Zaznamenat vratku" }).click()
  await refundDialog.getByLabel("Vrácená částka (Kč)").fill("800")
  await refundDialog.getByRole("button", { name: "Uložit vratku" }).click()
  await expect(refundDialog.getByText(/Vratka nesmí být vyšší/)).toBeVisible()
  await refundDialog.getByRole("button", { name: "Zrušit" }).click()

  // The same refund is in Platby.
  await page.goto(`${base}/payments?tab=refunds`)
  await expect(
    page.getByRole("region", { name: "Tabulka vratek" }).getByRole("row", { name: /Anna/ }),
  ).toContainText("300 Kč")

  // Ekonomika: expected income contains the paid part; refunds are not an expense.
  await page.goto(`${base}/economy`)
  await expect(page.getByText("Zatím žádné zaplacené výdaje")).toBeVisible()
  const summary = page.getByRole("region", { name: "Souhrn ekonomiky akce" })
  const chart = page.getByRole("list", { name: "Porovnání příjmů a výdajů" })
  await expect(chart.getByText(/^Očekávané příjmy:/)).toContainText("1 000 Kč")
  await expect(chart.getByText(/^Skutečné příjmy po vratkách:/)).toContainText("700 Kč")

  // What is left to pay leads to Platby.
  const owing = summary.getByRole("article", { name: "Zbývá doplatit" })
  await expect(owing).toContainText("300 Kč")
  await owing.getByRole("button", { name: "Přejít do Plateb" }).click()
  await expect(page).toHaveURL(/payments\?.*status=owing/)
  await page.goBack()

  await page.getByRole("button", { name: "Přidat první výdaj" }).click()
  const expenseDialog = page.getByRole("dialog", { name: "Přidat výdaj" })
  await expenseDialog.getByLabel("Název").fill("Pronájem chaty")
  await expenseDialog.getByLabel("Částka (Kč)").fill("250")
  await expenseDialog.getByRole("button", { name: "Uložit výdaj" }).click()
  await expect(expenseDialog).toBeHidden()

  await expect(chart.getByText(/^Zaplacené výdaje:/)).toContainText("250 Kč")
  await expect(summary.getByRole("article", { name: "Očekávaný výsledek" })).toContainText("750 Kč")
  await expect(summary.getByRole("article", { name: "Skutečná bilance" })).toContainText("450 Kč")

  // Saved data survive a reload.
  await page.reload()
  await expect(page.getByRole("cell", { name: "Pronájem chaty", exact: true })).toBeVisible()
  await expect(summary.getByRole("article", { name: "Skutečná bilance" })).toContainText("450 Kč")
})

test("the economy of another organizer's event is not available", async ({ page, playwright }) => {
  const event = await setUpEvent(page.request, { terms, rooms, isPremium: true })
  const stranger = await playwright.request.newContext()
  await signUpOrganizer(stranger)
  const response = await stranger.get(
    `${API_URL}/organizations/${event.organizationId}/events/${event.eventId}/economy`,
  )
  expect(response.status()).toBe(404)
  await stranger.dispose()
})
