import { expect, test, type Page } from "@playwright/test"

import {
  API_URL,
  newParticipant,
  register,
  setChangeApprovalDays,
  setUpEvent,
  signUpOrganizer,
  type OpenEvent,
  type TermSpec,
} from "./support/api"
import { closeDb, createMagicLink, decideTerms } from "./support/db"
import { chooseTransport, editAsOrganizer } from "./support/ui"

// Správa akce → Doprava (S5-03): who arrives and leaves by the shared
// transport per term and direction. Following terms are one stay, a free day
// splits it, the same choice holds for every stay, changes of the confirmed
// terms show after a refresh, and a request changes nothing until approved.

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

const terms: TermSpec[] = [
  // Inside the approval threshold below.
  { label: "Turnus 1", startDate: inDays(5), endDate: inDays(11), priceMinor: 100000 },
  // Starts the day after Turnus 1 ends: one stay with it.
  { label: "Turnus 2", startDate: inDays(12), endDate: inDays(18), priceMinor: 100000 },
  // A free day after Turnus 2: a separate stay.
  { label: "Turnus 3", startDate: inDays(20), endDate: inDays(26), priceMinor: 100000 },
]
const rooms = [{ label: "Chatka", baseBeds: 6, terms: [0, 1, 2] }]

test.afterAll(closeDb)

async function openTrip(page: Page, event: OpenEvent, term: number, direction: "there" | "back") {
  await page.goto(
    `/organizations/${event.organizationId}/events/${event.eventId}/transport?term=${event.termIds[term]}&direction=${direction}`,
  )
  await expect(page.getByRole("heading", { name: /^Cesta (tam|zpět) · / })).toBeVisible()
}

const travellers = (page: Page) =>
  page.getByRole("region", { name: "Cestující společnou dopravou" }).getByRole("row")

test("following terms are one stay, a separate stay travels again, and a cancelled term moves the departure", async ({
  page,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms, isPremium: true })
  const anna = newParticipant("Anna")
  const annaRegistration = await register(page.request, event.publicId, anna, [
    event.termIds[0]!,
    event.termIds[1]!,
  ])
  const petr = { ...newParticipant("Petr"), lastName: "Svoboda" }
  const petrRegistration = await register(
    page.request,
    event.publicId,
    petr,
    [event.termIds[0]!, event.termIds[2]!],
    { needs: { transportBack: "own" } },
  )
  await decideTerms(annaRegistration.id, "confirmed")
  await decideTerms(petrRegistration.id, "confirmed")

  // Both arrive together at Turnus 1.
  await openTrip(page, event, 0, "there")
  await expect(travellers(page)).toHaveCount(3)
  await expect(travellers(page).nth(1)).toContainText("Anna Nováková")
  await expect(travellers(page).nth(2)).toContainText("Petr Svoboda")

  // Anna stays on into Turnus 2; Petr leaves by himself.
  await openTrip(page, event, 0, "back")
  await expect(page.getByText("Společnou dopravou zatím nikdo nezvolil.")).toBeVisible()
  await openTrip(page, event, 1, "there")
  await expect(page.getByText("Na začátek termínu nikdo nepřijíždí")).toBeVisible()
  await openTrip(page, event, 1, "back")
  await expect(travellers(page).nth(1)).toContainText("Anna Nováková")

  // Petr's separate stay uses the same choice: there together, back by himself.
  await openTrip(page, event, 2, "there")
  await expect(travellers(page).nth(1)).toContainText("Petr Svoboda")

  // Anna leaves Turnus 2: after a refresh she departs at the end of Turnus 1.
  await page.goto(
    `/organizations/${event.organizationId}/events/${event.eventId}/registrations/${annaRegistration.id}`,
  )
  await editAsOrganizer(page, async () => {
    await page.getByRole("checkbox", { name: /^Turnus 2/ }).uncheck()
  })
  await openTrip(page, event, 0, "back")
  await expect(travellers(page).nth(1)).toContainText("Anna Nováková")
})

test("a participant's change inside the threshold waits for approval before it reaches the list", async ({
  page,
  browser,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms, isPremium: true })
  await setChangeApprovalDays(page.request, event, 14)
  const jana = newParticipant("Jana")
  const registration = await register(page.request, event.publicId, jana, [event.termIds[0]!])
  await decideTerms(registration.id, "confirmed")

  const context = await browser.newContext()
  const participant = await context.newPage()
  await participant.goto(`/my-registrations/verify?token=${await createMagicLink(jana.email)}`)
  await participant.waitForURL(/\/my-registrations$/)
  await participant.goto(`/my-registrations/${registration.id}/edit`)
  await chooseTransport(participant, { back: "Vlastní doprava" })
  await participant.getByRole("button", { name: "Zkontrolovat změny" }).click()
  await participant
    .getByRole("dialog", { name: "Kontrola změn přihlášky" })
    .getByRole("button", { name: "Odeslat žádost o schválení" })
    .click()
  await expect(participant.getByRole("heading", { name: "Žádost o změnu", level: 2 })).toBeVisible()
  await context.close()

  // Until approved, the original choice stays on the list.
  await openTrip(page, event, 0, "back")
  await expect(travellers(page).nth(1)).toContainText("Jana Nováková")

  await page.goto(
    `/organizations/${event.organizationId}/events/${event.eventId}/registrations/${registration.id}`,
  )
  await page.getByRole("button", { name: "Schválit" }).click()
  await expect(page.getByRole("button", { name: "Schválit" })).toHaveCount(0)
  await openTrip(page, event, 0, "back")
  await expect(page.getByText("Společnou dopravou zatím nikdo nezvolil.")).toBeVisible()
})

test("another organizer sees neither the page nor the list", async ({ page, browser }) => {
  const event = await setUpEvent(page.request, { terms, rooms, isPremium: true })
  const context = await browser.newContext()
  await signUpOrganizer(context.request)
  const response = await context.request.get(
    `${API_URL}/organizations/${event.organizationId}/events/${event.eventId}/transport`,
  )
  expect(response.status()).toBe(404)
  await context.close()
})

test("a boarding mark is saved for one journey, survives a reload and can be taken back", async ({
  page,
  browser,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms, isPremium: true })
  const anna = newParticipant("Anna")
  const registration = await register(page.request, event.publicId, anna, [event.termIds[0]!])
  await decideTerms(registration.id, "confirmed")
  const boarded = page.getByRole("checkbox", { name: "Nastoupil – Anna Nováková" })
  const count = page.getByRole("article", { name: "Nastoupilo" })

  await openTrip(page, event, 0, "there")
  await expect(count).toHaveText(/0\/1/)
  await boarded.click()
  await expect(boarded).toBeChecked()
  await expect(count).toHaveText(/1\/1/)
  // Ticking stays on the list instead of opening the registration.
  await expect(page).toHaveURL(/\/transport\?/)

  await page.reload()
  await expect(boarded).toBeChecked()
  await expect(count).toHaveText(/1\/1/)

  // The way back is another journey.
  await openTrip(page, event, 0, "back")
  await expect(boarded).not.toBeChecked()
  await expect(count).toHaveText(/0\/1/)

  await openTrip(page, event, 0, "there")
  await boarded.click()
  await expect(boarded).not.toBeChecked()
  await page.reload()
  await expect(boarded).not.toBeChecked()

  // Another organizer cannot mark anyone, even by a direct request.
  const context = await browser.newContext()
  await signUpOrganizer(context.request)
  const response = await context.request.put(
    `${API_URL}/organizations/${event.organizationId}/events/${event.eventId}/transport/terms/${event.termIds[0]}/there/travellers/${registration.id}/boarding`,
    { data: { date: terms[0]!.startDate, isBoarded: true } },
  )
  expect(response.status()).toBe(404)
  await context.close()
  await page.reload()
  await expect(boarded).not.toBeChecked()
})
