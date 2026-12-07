import { expect, test, type Page } from "@playwright/test"

import {
  newParticipant,
  recordPayment as recordApiPayment,
  register,
  setUpEvent,
  type OpenEvent,
} from "./support/api"
import { decideTerms } from "./support/db"
import { definition } from "./support/ui"

// Payments beyond the debt (S2-12) and the list catching up with a payment
// recorded in the detail (S2-11).

const terms = [
  { label: "Turnus", startDate: "2027-08-01", endDate: "2027-08-07", priceMinor: 100000 },
]
const rooms = [{ label: "Chatka", baseBeds: 1, terms: [0] }]

const registrationsUrl = (event: OpenEvent) =>
  `/organizations/${event.organizationId}/events/${event.eventId}/registrations`

async function recordPayment(page: Page, amount: string) {
  await page.getByRole("tab", { name: "Platby" }).click()
  await page.getByRole("button", { name: "Zaznamenat platbu" }).click()
  const dialog = page.getByRole("dialog", { name: "Zaznamenat platbu" })
  await dialog.getByLabel("Přijatá částka (Kč)").fill(amount)
  await dialog.getByRole("button", { name: "Uložit platbu" }).click()
  await expect(dialog).toBeHidden()
}

// One event for the whole money path: every event with registrations adds an
// accommodation evaluation to the worker's queue that later specs wait on.
test("an overpayment shows as Přeplatek in the detail and, without a reload, in the list and Platby", async ({
  page,
  request,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  const anna = newParticipant("Anna")
  const registration = await register(request, event.publicId, anna, event.termIds)
  await decideTerms(registration.id, "confirmed")
  const annaLink = `Přihláška ${anna.firstName} ${anna.lastName}`

  // Nothing received yet (S4-09): the whole price is due and the import is offered.
  await page.goto(`/organizations/${event.organizationId}/events/${event.eventId}/payments`)
  const balance = page
    .getByRole("region", { name: "Tabulka sald přihlášek" })
    .getByRole("row", { name: new RegExp(anna.firstName) })
  const summary = page.getByRole("region", { name: "Souhrn plateb celé akce" })
  await summary.getByRole("button", { name: "Zobrazit k doplacení" }).click()
  await expect(page).toHaveURL(/status=owing/)
  await expect(page.getByRole("combobox", { name: "Stav platby" })).toHaveText("K doplacení")
  const balances = page.getByRole("region", { name: "Tabulka sald přihlášek" })
  await expect(balances.getByRole("columnheader", { name: "K úhradě celkem" })).toBeVisible()
  await expect(balances.getByRole("columnheader", { name: "Zbývá zaplatit" })).toBeVisible()
  await expect(balance).toContainText("K doplacení")
  await page.getByRole("tab", { name: "Přijaté platby" }).click()
  await expect(page.getByText("Zatím žádné přijaté platby")).toBeVisible()

  // The list and the overview are loaded before the payment, so they have to catch up afterwards.
  await page.goto(registrationsUrl(event))
  const row = page.getByRole("row", { name: new RegExp(anna.firstName) })
  await expect(row).toContainText("K doplacení")
  await page.getByRole("link", { name: annaLink }).click()

  await recordPayment(page, "1200")
  await expect(definition(page, "Přeplatek")).toHaveText("200 Kč")

  await page.getByRole("link", { name: "Přihlášky" }).first().click()
  await expect(row).toContainText("Přeplatek")

  await page
    .getByRole("navigation", { name: "Navigace organizace a akce" })
    .getByRole("link", { name: "Platby" })
    .click()
  await expect(balance).toHaveText(/Přeplatek\s+200\s*Kč$/)
  await page.getByRole("tab", { name: "Přijaté platby" }).click()
  const payments = page.getByRole("region", { name: "Tabulka přijatých plateb" })
  await expect(payments.getByRole("row", { name: new RegExp(anna.firstName) })).toContainText(
    "1 200 Kč",
  )
  // A payment opens its registration.
  await payments.getByRole("link", { name: annaLink }).click()
  await expect(page).toHaveURL(new RegExp(`/registrations/${registration.id}#platby$`))
  await expect(page.locator("#platby")).toBeInViewport()
})

test("a payment without an obligation is an overpayment", async ({ page, request }) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  // Petr waits for the organizer's decision and owes nothing (S3-01).
  const petr = await register(request, event.publicId, newParticipant("Petr"), event.termIds)

  await page.goto(`${registrationsUrl(event)}/${petr.id}`)
  await recordPayment(page, "500")
  await expect(definition(page, "Přeplatek")).toHaveText("500 Kč")
})

test("received payments of the event are sorted by the chosen column", async ({
  page,
  request,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  const anna = newParticipant("Anna")
  const berta = newParticipant("Berta")
  for (const [participant, amountMinor] of [
    [anna, 30000],
    [berta, 10000],
  ] as const) {
    const registration = await register(request, event.publicId, participant, event.termIds)
    await decideTerms(registration.id, "confirmed")
    await recordApiPayment(page.request, event, registration.id, amountMinor)
  }

  await page.goto(`/organizations/${event.organizationId}/events/${event.eventId}/payments`)
  await page.getByRole("tab", { name: "Přijaté platby" }).click()
  await expect(page).toHaveURL(/tab=payments/)
  await page.goBack()
  await expect(page.getByRole("tab", { name: "Přihlášky" })).toHaveAttribute(
    "aria-selected",
    "true",
  )
  await page.goForward()
  await expect(page.getByRole("tab", { name: "Přijaté platby" })).toHaveAttribute(
    "aria-selected",
    "true",
  )
  const payments = page.getByRole("region", { name: "Tabulka přijatých plateb" })
  const names = () => payments.getByRole("row").filter({ has: page.getByRole("link") })
  const dateHeader = payments.getByRole("columnheader", { name: /Datum/ })
  const amountHeader = payments.getByRole("columnheader", { name: /Částka/ })

  // Newest first by default.
  await expect(dateHeader).toHaveAttribute("aria-sort", "descending")

  await amountHeader.getByRole("button").click()
  await expect(amountHeader).toHaveAttribute("aria-sort", "ascending")
  await expect(dateHeader).toHaveAttribute("aria-sort", "none")
  await expect(names().first()).toContainText("Berta")

  await amountHeader.getByRole("button").click()
  await expect(amountHeader).toHaveAttribute("aria-sort", "descending")
  await expect(names().first()).toContainText("Anna")
})
