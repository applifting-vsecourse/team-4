import { expect, test, type Page } from "@playwright/test"

import {
  newParticipant,
  register,
  setChangeApprovalDays,
  setHardAttribute,
  setUpEvent,
  type OpenEvent,
  type TermSpec,
} from "./support/api"
import { closeDb, createMagicLink, decideTerms, registrationIdOf } from "./support/db"
import { editAsOrganizer } from "./support/ui"

// Správa akce → Přihlášky → Detail účastníka → Upravit přihlášku (F10-1): the
// organizer edits the registration and its terms for the participant, at once
// and without approval. The participant sees the same saved data, the history
// names who made the change, and a term added later never overtakes those
// who queued for it before.

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

const terms: TermSpec[] = [
  // Inside the approval threshold below: the participant would need approval.
  { label: "Turnus 1", startDate: inDays(5), endDate: inDays(7), priceMinor: 100000 },
  { label: "Turnus 2", startDate: inDays(60), endDate: inDays(62), priceMinor: 100000 },
  { label: "Turnus 3", startDate: inDays(90), endDate: inDays(92), priceMinor: 150000 },
]
const rooms = [{ label: "Chatka", baseBeds: 5, terms: [0, 1, 2] }]

test.afterAll(closeDb)

const termRow = (page: Page, label: string) =>
  page.getByRole("listitem").filter({ hasText: new RegExp(`^${label}`) })

async function openOrganizerDetail(page: Page, event: OpenEvent, name: string) {
  await page.goto(`/organizations/${event.organizationId}/events/${event.eventId}/registrations`)
  await page
    .getByRole("link", { name: new RegExp(name) })
    .first()
    .click()
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible()
}

test("the organizer can change roommate wishes and the participant sees the saved history", async ({
  page,
  browser,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  const jana = newParticipant("Jana")
  const eva = newParticipant("Eva")
  const registration = await register(page.request, event.publicId, jana, [event.termIds[0]!])
  const evaRegistration = await register(page.request, event.publicId, eva, [event.termIds[0]!])
  await decideTerms(registration.id, "confirmed")
  await decideTerms(evaRegistration.id, "confirmed")

  await openOrganizerDetail(page, event, "Jana Nováková")
  await editAsOrganizer(page, async () => {
    await page.getByRole("button", { name: "Vybrat spolubydlící" }).click()
    const picker = page.getByRole("dialog", { name: "Výběr spolubydlících" })
    await expect(picker.getByRole("checkbox", { name: "Eva Nováková" })).toBeVisible()
    await picker.getByRole("checkbox", { name: "Eva Nováková" }).check()
    await picker.getByRole("button", { name: "Použít výběr" }).click()
  })
  await expect(page.getByText("Eva Nováková")).toBeVisible()
  await page.getByRole("tab", { name: "Historie" }).click()
  await expect(page.getByText(/Úprava přání na spolubydlící/)).toBeVisible()
  await expect(page.getByText(/^Organizátor .+ · /)).toBeVisible()

  const context = await browser.newContext()
  const participant = await context.newPage()
  await participant.goto(`/my-registrations/verify?token=${await createMagicLink(jana.email)}`)
  await expect(participant.getByRole("heading", { name: "Moje přihlášky", level: 1 })).toBeVisible()
  await participant.goto(`/my-registrations/${registration.id}`)
  await participant.getByRole("tab", { name: "Údaje přihlášky" }).click()
  await expect(
    participant.getByRole("list", { name: "Vybraní spolubydlící" }).getByText("Eva Nováková"),
  ).toBeVisible()
  await participant.getByRole("tab", { name: "Historie" }).click()
  await expect(participant.getByText(/Úprava přání na spolubydlící/)).toBeVisible()
  await expect(participant.getByText("Organizátor ·")).toBeVisible()
  await context.close()
})

test("the organizer changes data and terms at once; the participant sees the same", async ({
  page,
  browser,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  await setChangeApprovalDays(page.request, event, 14)
  const jana = newParticipant("Jana")
  const registration = await register(page.request, event.publicId, jana, event.termIds.slice(0, 2))
  await decideTerms(registration.id, "confirmed")

  await openOrganizerDetail(page, event, "Jana Nováková")
  await page.getByRole("link", { name: "Upravit přihlášku" }).click()
  // The e-mail is the participant's identity: shown, never editable.
  await expect(page.getByText(jana.email).first()).toBeVisible()
  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveCount(0)
  await page.getByLabel("Telefon").fill("+420 731 987 654")
  await page.getByRole("checkbox", { name: /^Turnus 1/ }).uncheck()
  await page.getByRole("checkbox", { name: /^Turnus 3/ }).check()
  await page.getByRole("button", { name: "Zkontrolovat změny" }).click()

  const review = page.getByRole("dialog", { name: "Kontrola změn přihlášky" })
  await expect(review.getByRole("row", { name: /Turnus 1.*Potvrzeno.*Odhlášeno/ })).toBeVisible()
  await expect(review.getByText(/ne od data přihlášky/)).toBeVisible()
  await expect(review.getByText(/účastník e-mail se shrnutím změny/)).toBeVisible()
  // Inside the threshold, yet no approval: the organizer decides.
  await expect(review.getByText(/musí schválit organizátor/)).toHaveCount(0)
  await review.getByRole("button", { name: "Potvrdit změnu" }).click()

  await expect(page.getByRole("link", { name: "Upravit přihlášku" })).toBeVisible()
  await page.getByRole("tab", { name: "Údaje přihlášky" }).click()
  await expect(page.getByText("+420731987654").first()).toBeVisible()
  await page.getByRole("tab", { name: "Pobyt" }).click()
  await expect(termRow(page, "Turnus 1")).toContainText("Odhlášeno")
  await expect(termRow(page, "Turnus 2")).toContainText("Potvrzeno")
  await expect(termRow(page, "Turnus 3")).toContainText("Čeká na rozhodnutí")
  await page.getByRole("tab", { name: "Historie" }).click()
  await expect(page.getByText(/^Organizátor .+ · /)).toBeVisible()

  // The participant sees the same saved registration, by the organizer.
  const context = await browser.newContext()
  const participant = await context.newPage()
  await participant.goto(`/my-registrations/verify?token=${await createMagicLink(jana.email)}`)
  await expect(participant.getByRole("heading", { name: "Moje přihlášky", level: 1 })).toBeVisible()
  await participant.goto(`/my-registrations/${registration.id}`)
  await expect(termRow(participant, "Turnus 1")).toContainText("Odhlášeno")
  await expect(termRow(participant, "Turnus 3")).toContainText("Čeká na rozhodnutí organizátora")
  await participant.getByRole("tab", { name: "Historie" }).click()
  await expect(participant.getByText("Organizátor ·")).toBeVisible()
  await context.close()
})

test("a term the organizer adds queues behind those already waiting for it", async ({ page }) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  await setHardAttribute(page.request, event, "gender")
  // Jana registered first, for Turnus 2 only; Eva queued for Turnus 1 afterwards.
  const jana = newParticipant("Jana")
  await register(page.request, event.publicId, jana, [event.termIds[1]!], { gender: "female" })
  const eva = newParticipant("Eva")
  await register(page.request, event.publicId, eva, [event.termIds[0]!], { gender: "female" })
  expect(await registrationIdOf(eva.email)).toBeTruthy()

  await openOrganizerDetail(page, event, "Jana Nováková")
  await editAsOrganizer(page, async () => {
    await page.getByRole("checkbox", { name: /^Turnus 1/ }).check()
  })

  await page.goto(
    `/organizations/${event.organizationId}/events/${event.eventId}/registrations?view=evaluation&evaluationTerm=${event.termIds[0]}&queue=female`,
  )
  await page.getByRole("button", { name: "Přepočítat" }).click()
  await expect(page.getByText("Aktuální návrh", { exact: true })).toBeVisible({ timeout: 20_000 })
  const queue = page
    .getByRole("tabpanel")
    .getByRole("table")
    .last()
    .getByRole("row")
    .filter({ has: page.getByRole("link") })
    .getByRole("link")
  // Jana's registration is older, but her interest in Turnus 1 is newer.
  await expect(queue).toHaveText([/Eva/, /Jana/])
})

test("a fully cancelled registration has its data corrected while its terms stay cancelled", async ({
  page,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  const jana = newParticipant("Jana")
  await register(page.request, event.publicId, jana, [event.termIds[1]!])

  await openOrganizerDetail(page, event, "Jana Nováková")
  await editAsOrganizer(page, async () => {
    await page.getByRole("checkbox", { name: /^Turnus 2/ }).uncheck()
  })
  await editAsOrganizer(page, async () => {
    // Any common notation of a valid number is accepted and stored as E.164.
    await page.getByLabel("Telefon").fill("+420 (731) 987-654")
  })

  await page.getByRole("tab", { name: "Údaje přihlášky" }).click()
  await expect(page.getByText("+420731987654").first()).toBeVisible()
  await page.getByRole("tab", { name: "Pobyt" }).click()
  await expect(termRow(page, "Turnus 2")).toContainText("Odhlášeno")
})

test("a missing required answer holds back a new term, not a correction of the data", async ({
  page,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  const jana = newParticipant("Jana")
  await register(page.request, event.publicId, jana, [event.termIds[1]!])
  // Rooms are split by gender only since Jana registered: her answer is missing.
  await setHardAttribute(page.request, event, "gender")

  await openOrganizerDetail(page, event, "Jana Nováková")
  await editAsOrganizer(page, async () => {
    await expect(page.getByText("Přihláška potřebuje doplnit odpověď")).toBeVisible()
    await page.getByLabel("Telefon").fill("731 987 654")
  })
  await page.getByRole("tab", { name: "Údaje přihlášky" }).click()
  await expect(page.getByText("+420731987654").first()).toBeVisible()

  await page.getByRole("link", { name: "Upravit přihlášku" }).click()
  await page.getByRole("checkbox", { name: /^Turnus 3/ }).check()
  await page.getByRole("button", { name: "Zkontrolovat změny" }).click()
  await expect(page.getByText(/i kdyby to mělo být „Nechci uvést“/)).toBeVisible()
  // The first invalid field takes the focus: the gender answer.
  await expect(page.getByRole("radio", { name: "Žena" })).toBeFocused()
  await expect(page.getByRole("dialog")).toHaveCount(0)
})

test("a request the participant files meanwhile blocks the save, and the edits stay", async ({
  page,
  browser,
}) => {
  const event = await setUpEvent(page.request, { terms, rooms })
  await setChangeApprovalDays(page.request, event, 14)
  const jana = newParticipant("Jana")
  const registration = await register(page.request, event.publicId, jana, [event.termIds[0]!])
  await decideTerms(registration.id, "confirmed")

  await openOrganizerDetail(page, event, "Jana Nováková")
  await page.getByRole("link", { name: "Upravit přihlášku" }).click()
  await page.getByLabel("Jméno").fill("Johana")

  // Meanwhile the participant asks for a change inside the approval threshold.
  const context = await browser.newContext()
  const participant = await context.newPage()
  await participant.goto(`/my-registrations/verify?token=${await createMagicLink(jana.email)}`)
  await participant.waitForURL(/\/my-registrations$/)
  await participant.goto(`/my-registrations/${registration.id}/edit`)
  await participant.getByLabel("Telefon").fill("+420 731 987 654")
  await participant.getByRole("button", { name: "Zkontrolovat změny" }).click()
  await participant
    .getByRole("dialog", { name: "Kontrola změn přihlášky" })
    .getByRole("button", { name: "Odeslat žádost o schválení" })
    .click()
  await expect(participant.getByRole("heading", { name: event.name, level: 1 })).toBeVisible()
  await expect(participant.getByText("Čeká na schválení", { exact: true })).toBeVisible()
  await context.close()

  await page.getByRole("button", { name: "Zkontrolovat změny" }).click()
  const review = page.getByRole("dialog", { name: "Kontrola změn přihlášky" })
  await expect(review.getByText(/Účastník mezitím požádal o změnu přihlášky/)).toBeVisible()
  await expect(review.getByRole("link", { name: "Rozhodnout o žádosti" })).toBeVisible()
  await review.getByRole("button", { name: "Zpět k úpravám" }).click()
  await expect(page.getByLabel("Jméno")).toHaveValue("Johana")
})
