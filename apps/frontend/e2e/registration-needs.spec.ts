import { expect, test, type Browser, type Page } from "@playwright/test"

import { API_URL, newParticipant, setUpEvent, type OpenEvent, type TermSpec } from "./support/api"
import { closeDb, createMagicLink } from "./support/db"
import {
  chooseTransport,
  definition,
  editAsOrganizer,
  sendRegistration,
  toRegistrationStep,
} from "./support/ui"

// Transport, diet and health (F63): entered once in the public form, read by
// the participant and the organizer, corrected by the organizer, changed by
// the participant through F35-2a, and never exposed on a public surface.

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

const terms: TermSpec[] = [
  { label: "Turnus 1", startDate: inDays(60), endDate: inDays(62), priceMinor: 100000 },
  { label: "Turnus 2", startDate: inDays(90), endDate: inDays(92), priceMinor: 100000 },
]
const rooms = [{ label: "Chatka", baseBeds: 5, terms: [0, 1] }]

const HEALTH = "Astma, s sebou inhalátor."

test.afterAll(closeDb)

const needsCard = (page: Page) =>
  page.locator("[data-slot=card]").filter({ hasText: "Doprava, strava a zdraví" })

const openDetails = (page: Page) => page.getByRole("tab", { name: "Údaje přihlášky" }).click()

/** Jana registers through the public form for both terms, with her needs. */
async function registerWithNeeds(page: Page, event: OpenEvent) {
  const jana = newParticipant("Jana")
  await page.goto(`/e/${event.publicId}/registration`)
  await page.getByRole("checkbox", { name: /Turnus 1/ }).check()
  await page.getByRole("checkbox", { name: /Turnus 2/ }).check()
  await toRegistrationStep(page, "Termíny", "Účastník a kontakt")
  await page.getByLabel("Jméno").fill(jana.firstName)
  await page.getByLabel("Příjmení").fill(jana.lastName)
  await page.getByLabel("E-mail").fill(jana.email)
  await page.getByLabel("Telefon").fill("+420 777 123 456")
  await toRegistrationStep(page, "Účastník a kontakt", "Doplňující údaje")
  await expect(
    page.getByText("Navazující termíny jsou jeden pobyt, mezi nimi se necestuje."),
  ).toHaveCount(0)
  await chooseTransport(page, { back: "Vlastní doprava" })
  await page.getByLabel("Poznámka k dopravě tam").fill("Nastupujeme v Pardubicích.")
  await page.getByLabel("Poznámka k dopravě zpět").fill("Vyzvedne mě rodič.")
  await page.getByRole("checkbox", { name: "Vegetariánská" }).check()
  await page.getByRole("checkbox", { name: "Bezlaktózová" }).check()
  await page.getByLabel("Poznámka ke stravě").fill("Bez ořechů.")
  await page.getByLabel("Zdravotní omezení").fill(HEALTH)
  await sendRegistration(page, "Doplňující údaje")
  await expect(page.getByRole("heading", { name: "Přihláška je uložená" })).toBeVisible()
  // The public result carries none of it.
  await expect(page.getByText(HEALTH)).toBeHidden()
  return jana
}

async function openOwnDetail(browser: Browser, email: string, eventName: string) {
  const context = await browser.newContext()
  const participant = await context.newPage()
  await participant.goto(`/my-registrations/verify?token=${await createMagicLink(email)}`)
  await expect(participant.getByRole("heading", { name: "Moje přihlášky", level: 1 })).toBeVisible()
  await participant
    .getByRole("link", { name: new RegExp(eventName) })
    .first()
    .click()
  await expect(participant.getByRole("heading", { name: eventName, level: 1 })).toBeVisible()
  await openDetails(participant)
  return { participant, context }
}

async function openOrganizerDetail(page: Page, event: OpenEvent) {
  await page.goto(`/organizations/${event.organizationId}/events/${event.eventId}/registrations`)
  await page
    .getByRole("link", { name: /Jana Nováková/ })
    .first()
    .click()
  await expect(page.getByRole("heading", { name: "Jana Nováková", level: 1 })).toBeVisible()
  await openDetails(page)
}

test("the needs entered in the form reach the participant and the organizer, who corrects them", async ({
  page,
  browser,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  const visitorContext = await browser.newContext()
  const jana = await registerWithNeeds(await visitorContext.newPage(), event)
  await visitorContext.close()

  const { participant, context } = await openOwnDetail(browser, jana.email, event.name)
  const own = needsCard(participant)
  await expect(definition(own, "Doprava tam")).toContainText("Společná doprava")
  await expect(definition(own, "Doprava tam")).toContainText("Nastupujeme v Pardubicích.")
  await expect(definition(own, "Doprava zpět")).toContainText("Vlastní doprava")
  await expect(definition(own, "Doprava zpět")).toContainText("Vyzvedne mě rodič.")
  // The diets read as one line of text, the note below them (S5-T08).
  await expect(own.getByText("Vegetariánská, Bezlaktózová")).toBeVisible()
  await expect(own.getByText("Bez ořechů.")).toBeVisible()
  await expect(own.getByText(HEALTH)).toBeVisible()

  await openOrganizerDetail(page, event)
  const managed = needsCard(page)
  await expect(managed.getByText(HEALTH)).toBeVisible()
  await editAsOrganizer(page, async () => {
    // A chosen way is changed, never cleared (S5-03).
    await chooseTransport(page, { there: "Vlastní doprava" })
    await page.getByLabel("Poznámka k dopravě tam").fill("")
    await page.getByLabel("Zdravotní omezení").fill("Astma, inhalátor má u sebe vedoucí.")
  })

  await expect(managed.getByText("Astma, inhalátor má u sebe vedoucí.")).toBeVisible()
  await expect(definition(managed, "Doprava tam")).toHaveText("Vlastní doprava")
  await expect(managed.getByText("Vegetariánská, Bezlaktózová")).toBeVisible()
  await page.reload()
  await expect(needsCard(page).getByText("Astma, inhalátor má u sebe vedoucí.")).toBeVisible()

  await participant.reload()
  await expect(own.getByText("Astma, inhalátor má u sebe vedoucí.")).toBeVisible()
  await expect(definition(own, "Doprava tam")).toHaveText("Vlastní doprava")

  // No public surface exposes them.
  const publicDetail = await page.request.get(`${API_URL}/public/events/${event.publicId}`)
  expect(await publicDetail.text()).not.toContain("inhalátor")
  await context.close()
})

test("the participant changes the needs through the registration change", async ({
  page,
  browser,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  const visitorContext = await browser.newContext()
  const jana = await registerWithNeeds(await visitorContext.newPage(), event)
  await visitorContext.close()
  const { participant, context } = await openOwnDetail(browser, jana.email, event.name)

  await participant.getByRole("link", { name: "Upravit přihlášku" }).click()
  await participant.getByRole("checkbox", { name: "Bez omezení" }).check()
  await expect(participant.getByRole("checkbox", { name: "Vegetariánská" })).not.toBeChecked()
  await expect(participant.getByLabel("Poznámka k dopravě tam")).toHaveValue(
    "Nastupujeme v Pardubicích.",
  )
  await expect(participant.getByLabel("Poznámka k dopravě zpět")).toHaveValue("Vyzvedne mě rodič.")
  await expect(participant.getByLabel("Poznámka ke stravě")).toHaveValue("Bez ořechů.")
  await participant.getByLabel("Poznámka ke stravě").fill("")
  await participant.getByLabel("Zdravotní omezení").fill("")
  await participant.getByRole("button", { name: "Zkontrolovat změny" }).click()

  const review = participant.getByRole("dialog", { name: "Kontrola změn přihlášky" })
  await expect(review.getByRole("cell", { name: "Strava" })).toBeVisible()
  await expect(review.getByRole("cell", { name: "Bez omezení" })).toBeVisible()
  // The health note is reported cleared, never by its text (#561).
  await expect(review.getByRole("cell", { name: "Smazáno" })).toBeVisible()
  await expect(review.getByText(HEALTH)).toHaveCount(0)
  await review.getByRole("button", { name: "Potvrdit změnu" }).click()

  await expect(participant.getByRole("heading", { name: event.name, level: 1 })).toBeVisible()
  await openDetails(participant)
  const own = needsCard(participant)
  await expect(definition(own, "Strava")).toHaveText("Bez omezení")
  // An emptied health field is "Neuvedeno", not a confirmation of no limits.
  await expect(definition(own, "Zdravotní omezení")).toHaveText("Neuvedeno")
  await participant.getByRole("tab", { name: "Historie" }).click()
  await expect(participant.getByRole("cell", { name: "Smazáno" })).toBeVisible()
  await expect(participant.getByText(HEALTH)).toHaveCount(0)

  await openOrganizerDetail(page, event)
  await expect(needsCard(page).getByText("Bez omezení")).toBeVisible()
  await context.close()
})
