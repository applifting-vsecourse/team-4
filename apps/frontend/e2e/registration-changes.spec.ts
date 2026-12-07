import { expect, test, type Browser, type Page } from "@playwright/test"

import {
  newParticipant,
  register,
  setChangeApprovalDays,
  setUpEvent,
  type OpenEvent,
  type TermSpec,
} from "./support/api"
import { closeDb, createMagicLink, decideTerms } from "./support/db"

// Changing an own registration (F35-2a): a move outside the organizer's
// approval threshold is made at once; a change touching a term inside it
// becomes a request that the organizer approves or rejects.

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

// Turnus 1 starts inside the 14-day threshold, the others outside it.
const terms: TermSpec[] = [
  { label: "Turnus 1", startDate: inDays(5), endDate: inDays(7), priceMinor: 100000 },
  { label: "Turnus 2", startDate: inDays(60), endDate: inDays(62), priceMinor: 100000 },
  { label: "Turnus 3", startDate: inDays(90), endDate: inDays(92), priceMinor: 150000 },
]
const rooms = [{ label: "Chatka", baseBeds: 5, terms: [0, 1, 2] }]

test.afterAll(closeDb)

/** Jana is confirmed in Turnus 1 and 2; the participant page is logged in. */
async function setUp(browser: Browser, organizerPage: Page) {
  const event = await setUpEvent(organizerPage.request, { terms, rooms })
  await setChangeApprovalDays(organizerPage.request, event, 14)
  const jana = newParticipant("Jana")
  const registration = await register(
    organizerPage.request,
    event.publicId,
    jana,
    event.termIds.slice(0, 2),
  )
  await decideTerms(registration.id, "confirmed")

  const context = await browser.newContext()
  const participant = await context.newPage()
  await participant.goto(`/my-registrations/verify?token=${await createMagicLink(jana.email)}`)
  await expect(participant.getByRole("heading", { name: "Moje přihlášky", level: 1 })).toBeVisible()
  await participant.goto(`/my-registrations/${registration.id}`)
  await expect(participant.getByRole("heading", { name: event.name, level: 1 })).toBeVisible()
  return { event, registration, participant, context }
}

const termRow = (page: Page, label: string) =>
  page
    .getByRole("list", { name: "Termíny přihlášky" })
    .getByRole("listitem")
    .filter({ hasText: new RegExp(`^${label}`) })

async function openOrganizerRequest(page: Page, event: OpenEvent, registrationId: string) {
  await page.goto(
    `/organizations/${event.organizationId}/events/${event.eventId}/registrations?view=approvals`,
  )
  await expect(page.getByRole("tab", { name: /Ke schválení/ })).toHaveAttribute(
    "data-state",
    "active",
  )
  await page.getByRole("link", { name: "Přihláška Jana Nováková" }).click()
  await expect(page).toHaveURL(new RegExp(registrationId))
}

test("replacing a term outside the approval threshold is made at once", async ({
  page,
  browser,
}) => {
  const { event, participant, context } = await setUp(browser, page)

  await participant.getByRole("link", { name: "Upravit přihlášku" }).click()
  await participant.getByRole("checkbox", { name: /^Turnus 2/ }).uncheck()
  await participant.getByRole("checkbox", { name: /^Turnus 3/ }).check()
  await participant.getByRole("button", { name: "Zkontrolovat změny" }).click()

  const review = participant.getByRole("dialog", { name: "Kontrola změn přihlášky" })
  // The review lists the term that stays, the removed one and the added one.
  await expect(review.getByRole("row", { name: /Turnus 1.*Potvrzeno.*Potvrzeno/ })).toBeVisible()
  await expect(review.getByRole("row", { name: /Turnus 2.*Potvrzeno.*Odhlášeno/ })).toBeVisible()
  await expect(review.getByRole("row", { name: /Turnus 3/ })).toBeVisible()
  await expect(
    review.getByText("Storno poplatek a případnou vratku řeší organizátor"),
  ).toBeVisible()
  await expect(
    review.getByText(/Účast v termínu Turnus 3 se vyhodnotí podle kapacity/),
  ).toBeVisible()
  await review.getByRole("button", { name: "Potvrdit změnu" }).click()

  await expect(participant.getByRole("heading", { name: event.name, level: 1 })).toBeVisible()
  await expect(termRow(participant, "Turnus 2")).toContainText("Odhlášeno")
  await expect(termRow(participant, "Turnus 3")).toContainText("Čeká na rozhodnutí organizátora")
  await expect(termRow(participant, "Turnus 1")).toContainText("Potvrzeno")
  await participant.getByRole("tab", { name: "Historie" }).click()
  await expect(participant.getByText(/^Historie změn/)).toBeVisible()
  await context.close()
})

test("a term is added next to the held ones without losing them (F35-2c)", async ({
  page,
  browser,
}) => {
  const { event, participant, context } = await setUp(browser, page)

  await participant.getByRole("link", { name: "Upravit přihlášku" }).click()
  await expect(participant.getByRole("checkbox", { name: /^Turnus 1/ })).toBeChecked()
  await expect(participant.getByRole("checkbox", { name: /^Turnus 2/ })).toBeChecked()
  await participant.getByRole("checkbox", { name: /^Turnus 3/ }).check()
  // The form says what the selection does before the review.
  await expect(
    participant.getByRole("status").filter({ hasText: "Přidání termínu Turnus 3" }),
  ).toContainText("Stávající termíny zůstanou")
  await participant.getByRole("button", { name: "Zkontrolovat změny" }).click()

  const review = participant.getByRole("dialog", { name: "Kontrola změn přihlášky" })
  await expect(review.getByRole("row", { name: /Turnus 1.*Potvrzeno.*Potvrzeno/ })).toBeVisible()
  await expect(review.getByRole("row", { name: /Turnus 2.*Potvrzeno.*Potvrzeno/ })).toBeVisible()
  await expect(
    review.getByText(/Účast v termínu Turnus 3 se vyhodnotí podle kapacity/),
  ).toBeVisible()
  // Nothing is given up, so no consent and no storno notice.
  await expect(review.getByRole("checkbox")).toHaveCount(0)
  await expect(review.getByText(/Storno poplatek/)).toBeHidden()
  await review.getByRole("button", { name: "Potvrdit změnu" }).click()

  await expect(participant.getByRole("heading", { name: event.name, level: 1 })).toBeVisible()
  await expect(termRow(participant, "Turnus 1")).toContainText("Potvrzeno")
  await expect(termRow(participant, "Turnus 2")).toContainText("Potvrzeno")
  await expect(termRow(participant, "Turnus 3")).toBeVisible()

  // Every term of the event is held now: nothing more can be added.
  await participant.getByRole("link", { name: "Upravit přihlášku" }).click()
  await expect(participant.getByText(/Další termín není k dispozici/)).toBeVisible()
  await context.close()
})

test("unticking a held term cancels only that term (F35-2c)", async ({ page, browser }) => {
  const { event, participant, context } = await setUp(browser, page)

  await participant.getByRole("link", { name: "Upravit přihlášku" }).click()
  await participant.getByRole("checkbox", { name: /^Turnus 2/ }).uncheck()
  await expect(
    participant.getByRole("status").filter({ hasText: "Odhlášení z termínu Turnus 2" }),
  ).toContainText("Místo se uvolní")
  await participant.getByRole("button", { name: "Zkontrolovat změny" }).click()

  const review = participant.getByRole("dialog", { name: "Odhlášení" })
  await expect(review.getByRole("row", { name: /Turnus 1.*Potvrzeno.*Potvrzeno/ })).toBeVisible()
  await expect(review.getByRole("row", { name: /Turnus 2.*Potvrzeno.*Odhlášeno/ })).toBeVisible()
  await review.getByRole("button", { name: "Potvrdit odhlášení" }).click()

  await expect(participant.getByRole("heading", { name: event.name, level: 1 })).toBeVisible()
  await expect(termRow(participant, "Turnus 1")).toContainText("Potvrzeno")
  await expect(termRow(participant, "Turnus 2")).toContainText("Odhlášeno")
  await context.close()
})

test("a change inside the threshold waits for the organizer, who approves it", async ({
  page,
  browser,
}) => {
  const { event, registration, participant, context } = await setUp(browser, page)

  await participant.getByRole("link", { name: "Upravit přihlášku" }).click()
  await participant.getByRole("textbox", { name: /Telefon/ }).fill("+420 731 987 654")
  await participant.getByRole("button", { name: "Zkontrolovat změny" }).click()
  const review = participant.getByRole("dialog", { name: "Kontrola změn přihlášky" })
  await expect(review.getByText("Změnu musí schválit organizátor")).toBeVisible()
  await review.getByRole("button", { name: "Odeslat žádost o schválení" }).click()

  await expect(participant.getByRole("heading", { name: event.name, level: 1 })).toBeVisible()
  await expect(participant.getByText("Čeká na schválení", { exact: true })).toBeVisible()
  await expect(participant.getByRole("link", { name: "Upravit přihlášku" })).toBeVisible()

  await participant.getByRole("link", { name: "Upravit přihlášku" }).click()
  await expect(participant.getByRole("alert")).toContainText(
    "Žádost o změnu čeká na schválení organizátora.",
  )
  await expect(participant.getByRole("textbox", { name: "Telefon" })).not.toBeVisible()
  await expect(participant.getByRole("region", { name: "Přání na spolubydlící" })).toBeVisible()
  await participant.getByRole("link", { name: "Detail přihlášky" }).click()
  await expect(participant.getByText("Čeká na schválení", { exact: true })).toBeVisible()

  await openOrganizerRequest(page, event, registration.id)
  await expect(page.getByText("+420731987654")).toBeVisible()
  await expect(page.getByText("+420777123456").first()).toBeVisible()
  await page.getByRole("button", { name: "Schválit" }).click()
  await page.getByRole("tab", { name: "Historie" }).click()
  // A decided request is history only, never shown as an open request.
  await expect(page.getByText(/– schváleno$/)).toBeVisible()
  await expect(page.getByRole("heading", { name: "Žádost o změnu" })).toBeHidden()

  await participant.reload()
  await participant.getByRole("tab", { name: "Historie" }).click()
  await expect(participant.getByText("Schváleno").first()).toBeVisible()
  await expect(participant.getByRole("link", { name: "Upravit přihlášku" })).toBeVisible()
  await context.close()
})

test("a rejected request leaves the registration as it was", async ({ page, browser }) => {
  const { event, registration, participant, context } = await setUp(browser, page)

  await participant.getByRole("button", { name: "Zrušit účast" }).click()
  const review = participant.getByRole("dialog", { name: "Odhlášení" })
  await review.getByRole("button", { name: "Odeslat žádost o schválení" }).click()
  await expect(participant.getByText("Čeká na schválení", { exact: true })).toBeVisible()

  await openOrganizerRequest(page, event, registration.id)
  await page.getByRole("button", { name: "Zamítnout" }).click()
  await page.getByRole("tab", { name: "Historie" }).click()
  await expect(page.getByText(/– zamítnuto$/)).toBeVisible()
  await expect(page.getByRole("heading", { name: "Žádost o změnu" })).toBeHidden()

  await participant.reload()
  await participant.getByRole("tab", { name: "Historie" }).click()
  await expect(participant.getByText("Zamítnuto").first()).toBeVisible()
  await participant.getByRole("tab", { name: "Pobyt" }).click()
  await expect(termRow(participant, "Turnus 1")).toContainText("Potvrzeno")
  await expect(termRow(participant, "Turnus 2")).toContainText("Potvrzeno")
  await context.close()
})

test("without a request the queue is empty", async ({ page }) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  await page.goto(
    `/organizations/${event.organizationId}/events/${event.eventId}/registrations?view=approvals`,
  )
  await expect(page.getByText("Žádné změny nečekají na schválení")).toBeVisible()
})
