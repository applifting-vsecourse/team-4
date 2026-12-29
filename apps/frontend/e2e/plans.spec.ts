import { expect, test, type Page } from "@playwright/test"

import { createOrganization, setUpEvent, signUpOrganizer } from "./support/api"
import { closeDb } from "./support/db"
import { definition } from "./support/ui"

// Nastavení organizace → Tarif a platby (#651): activation and manual renewal
// of Premium through the test payment, through the real UI, API and database.

test.afterAll(closeDb)

const tariff = (page: Page) => page.getByRole("tabpanel", { name: "Tarif a platby" })

async function confirmSummary(page: Page, trigger: string) {
  await tariff(page).getByRole("button", { name: trigger }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByText("Testovací provoz: peníze se nestrhávají.")).toBeVisible()
  await dialog.getByRole("button", { name: "Pokračovat k platbě" }).click()
  await expect(page.getByRole("heading", { name: "Testovací platba", level: 1 })).toBeVisible()
}

test("a refused payment keeps Free; a paid one activates Premium and a renewal extends it", async ({
  page,
}) => {
  await signUpOrganizer(page.request)
  const organization = await createOrganization(page.request)
  await page.goto(`/organizations/${organization.id}`)
  await page
    .getByRole("navigation", { name: "Navigace organizace a akce" })
    .getByRole("link", { name: "Nastavení" })
    .click()
  await expect(page.getByRole("heading", { name: "Nastavení organizace", level: 1 })).toBeVisible()
  await expect(tariff(page).getByText("Free", { exact: true })).toBeVisible()

  // Closing the summary stores nothing.
  await tariff(page).getByRole("button", { name: "Vybrat měsíční předplatné" }).click()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toBeHidden()
  await expect(
    tariff(page).getByRole("button", { name: "Vybrat měsíční předplatné" }),
  ).toBeFocused()

  await confirmSummary(page, "Vybrat měsíční předplatné")
  await page.getByRole("button", { name: "Odmítnout platbu" }).click()
  await expect(page.getByText("Platba se nezdařila")).toBeVisible()
  await page.reload()
  await expect(page.getByText("Platba se nezdařila")).toBeVisible()

  await page.getByRole("button", { name: "Zkusit znovu" }).click()
  await page.getByRole("button", { name: /^Zaplatit 399/ }).click()
  await expect(page.getByText("Předplatné je aktivní")).toBeVisible()
  // A refresh shows the stored result instead of paying again.
  await page.reload()
  await expect(page.getByText("Předplatné je aktivní")).toBeVisible()
  await expect(page.getByRole("button", { name: /^Zaplatit/ })).toHaveCount(0)

  await page.getByRole("link", { name: "Zpět na Tarif a platby" }).click()
  await expect(definition(tariff(page), "Tarif")).toHaveText("Premium měsíčně")
  const paidUntil = await definition(tariff(page), "Platí do").textContent()
  await expect(tariff(page).getByRole("button", { name: /Vybrat/ })).toHaveCount(0)

  // The renewal continues where the paid month ends.
  await confirmSummary(page, "Obnovit předplatné")
  await expect(definition(page, "Platnost")).toContainText(paidUntil ?? "")
  await page.getByRole("button", { name: /^Zaplatit 399/ }).click()
  await expect(page.getByText("Předplatné je obnovené")).toBeVisible()
  await page.getByRole("link", { name: "Zpět na Tarif a platby" }).click()
  await expect(definition(tariff(page), "Platí do")).not.toHaveText(paidUntil ?? "")
})

test("Premium activated from an event's section leads back to it", async ({ page }) => {
  const event = await setUpEvent(page.request, {
    terms: [
      { label: "Turnus", startDate: "2027-08-01", endDate: "2027-08-07", priceMinor: 100000 },
    ],
    rooms: [{ label: "Chatka", baseBeds: 2, terms: [0] }],
  })
  await page.goto(
    `/organizations/${event.organizationId}/settings?eventId=${event.eventId}&section=rooms`,
  )
  await confirmSummary(page, "Vybrat roční předplatné")
  await page.getByRole("button", { name: /^Zaplatit 1/ }).click()
  await page.getByRole("link", { name: "Zpět na Ubytování" }).click()
  await expect(page.getByRole("heading", { name: "Ubytování", level: 1 })).toBeVisible()
})
