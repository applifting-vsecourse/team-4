import { expect, test } from "@playwright/test"

import {
  API_URL,
  confirm,
  newParticipant,
  register,
  setUpEvent,
  type OpenEvent,
  type TermSpec,
} from "./support/api"
import { closeDb, endPremium } from "./support/db"

// The Premium parts of an event follow its organization's plan: locked in
// Free in their usual place, opened by the test payment, locked again once
// the subscription ends, with the saved data kept. The backend refuses the
// same operations to a direct request.

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

const terms: TermSpec[] = [
  { label: "Turnus 1", startDate: inDays(10), endDate: inDays(12), priceMinor: 100000 },
]
const rooms = [{ label: "Chatka A", baseBeds: 2, terms: [0] }]

const eventPath = (event: OpenEvent, page: string) =>
  `/organizations/${event.organizationId}/events/${event.eventId}/${page}`

test.afterAll(closeDb)

test("Free locks the meal counts; the dialog leads to Tarif a platby and the payment unlocks them", async ({
  page,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  const refused = await page.request.get(`${API_URL}${eventPath(event, "transport")}`)
  expect(refused.status()).toBe(403)
  expect(await refused.json()).toMatchObject({
    code: "premium_required",
    feature: "transport_lists",
  })

  await page.goto(eventPath(event, "meals"))
  await expect(page.getByText("Výstupy pro kuchyň jsou součástí Premium")).toBeVisible()
  const unlock = page.getByRole("button", { name: "Odemknout Premium" })

  // Opening and closing the dialog changes nothing.
  await unlock.click()
  const dialog = page.getByRole("dialog", { name: "Výstupy pro kuchyň jsou součástí Premium" })
  await expect(dialog).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(unlock).toBeFocused()

  await unlock.click()
  await dialog.getByRole("link", { name: "Vybrat tarif" }).click()
  await expect(page.getByRole("heading", { name: "Nastavení organizace", level: 1 })).toBeVisible()
  await page.getByRole("button", { name: "Vybrat měsíční předplatné" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Pokračovat k platbě" }).click()
  await page.getByRole("button", { name: /^Zaplatit 399/ }).click()
  await expect(page.getByText("Předplatné je aktivní")).toBeVisible()

  await page.getByRole("link", { name: "Zpět na Stravování" }).click()
  await expect(page.getByRole("heading", { name: "Denní počty strávníků" })).toBeVisible()
  await expect(page.getByText("Výstupy pro kuchyň jsou součástí Premium")).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole("heading", { name: "Denní počty strávníků" })).toBeVisible()
})

test("when Premium ends, the proposals lock again and the saved rooms stay to manage by hand", async ({
  page,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms, isPremium: true })
  const { id } = await register(page.request, event.publicId, newParticipant("Jana"), [
    event.termIds[0]!,
  ])
  await confirm(page.request, event, event.termIds[0]!, id)
  const proposals = `${API_URL}${eventPath(event, "accommodation")}/terms/${event.termIds[0]}/room-proposal`
  expect((await page.request.get(proposals)).status()).toBe(200)

  await endPremium(event.organizationId)

  expect((await page.request.get(proposals)).status()).toBe(403)
  await page.goto(`${eventPath(event, "rooms")}?tab=split`)
  await expect(page.getByText("Návrhy pokojů jsou součástí Premium")).toBeVisible()
  await expect(page.getByRole("region", { name: "Návrh pokojů" })).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Uložené rozdělení" })).toBeVisible()
  await page.goto(eventPath(event, "transport"))
  await expect(page.getByText("Dopravní seznamy a tisk jsou součástí Premium")).toBeVisible()
  expect((await page.request.get(`${API_URL}${eventPath(event, "economy")}`)).status()).toBe(403)
  await page.goto(eventPath(event, "economy"))
  await expect(page.getByText("Ekonomika a výdaje jsou součástí Premium")).toBeVisible()
})
