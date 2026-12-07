import { expect, test, type Page } from "@playwright/test"

import { newParticipant, register, setUpEvent, type TermSpec } from "./support/api"
import { closeDb, createMagicLink, decideTerms } from "./support/db"

// Detail přihlášky → Upravit přihlášku → Ubytování (S4-05): a confirmed
// participant includes other confirmed participants of the event in the
// shared form confirmation; the organizer sees the wishes. A participant
// who is not confirmed sees no participant names and is no candidate.

const terms: TermSpec[] = [
  { label: "1. turnus", startDate: "2027-07-01", endDate: "2027-07-07", priceMinor: 100000 },
]

const openDetails = (page: Page) => page.getByRole("tab", { name: "Údaje přihlášky" }).click()

test.afterAll(closeDb)

test("a confirmed participant picks roommates, and the organizer sees them", async ({
  browser,
  page,
}) => {
  const event = await setUpEvent(page.request, { terms })
  const people = {
    jana: newParticipant("Jana"),
    eva: newParticipant("Eva"),
    petra: newParticipant("Petra"),
    olga: newParticipant("Olga"),
  }
  const ids: Record<string, string> = {}
  for (const [key, person] of Object.entries(people)) {
    ids[key] = (await register(page.request, event.publicId, person, event.termIds)).id
  }
  await decideTerms(ids.jana!, "confirmed")
  await decideTerms(ids.eva!, "confirmed")
  await decideTerms(ids.petra!, "confirmed")
  await decideTerms(ids.olga!, "waitlisted")

  const participant = await browser.newContext()
  const portal = await participant.newPage()
  const signIn = async (email: string) => {
    await portal.goto(`/my-registrations/verify?token=${await createMagicLink(email)}`)
    await expect(portal.getByRole("heading", { name: "Moje přihlášky", level: 1 })).toBeVisible()
  }

  // Olga is not confirmed: the detail explains when she can choose, with no names.
  await signIn(people.olga.email)
  await portal.goto(`/my-registrations/${ids.olga}`)
  await openDetails(portal)
  await expect(portal.getByText("Spolubydlící si můžete vybrat po potvrzení účasti.")).toBeVisible()
  await expect(
    portal.getByRole("button", { name: /Vybrat spolubydlící|Upravit výběr/ }),
  ).toHaveCount(0)

  await signIn(people.jana.email)
  await portal.goto(`/my-registrations/${ids.jana}`)
  await openDetails(portal)
  await expect(portal.getByText("Zatím nemáte nikoho vybraného.")).toBeVisible()
  await portal.getByRole("link", { name: "Upravit přihlášku" }).click()
  const picker = portal.getByRole("dialog", { name: "Výběr spolubydlících" })
  await expect(portal.getByRole("heading", { name: "Upravit přihlášku" })).toBeVisible()
  await portal.getByRole("button", { name: "Vybrat spolubydlící" }).click()
  // Only the other confirmed participants: never Jana herself or Olga.
  await expect(picker.getByRole("checkbox")).toHaveCount(2)
  await expect(picker.getByRole("checkbox", { name: "Olga Nováková" })).toHaveCount(0)
  await picker.getByPlaceholder("Hledat účastníka…").fill("Eva")
  await picker.getByRole("checkbox", { name: "Eva Nováková" }).click()
  await expect(picker).toBeVisible()
  await expect(picker.getByRole("list", { name: "Vybraní spolubydlící" })).toContainText(
    "Eva Nováková",
  )
  await picker.getByRole("button", { name: "Použít výběr" }).click()
  await expect(portal.getByRole("list", { name: "Vybraní spolubydlící" })).toContainText(
    "Eva Nováková",
  )
  await expect(portal.getByText("Zatím nemáte nikoho vybraného.")).toHaveCount(0)
  // Leaving the form before its shared confirmation keeps stored wishes unchanged.
  await portal.getByRole("button", { name: "Zpět bez uložení" }).click()
  await portal.getByRole("button", { name: "Odejít bez uložení" }).click()
  await openDetails(portal)
  await expect(portal.getByText("Zatím nemáte nikoho vybraného.")).toBeVisible()
  await portal.getByRole("link", { name: "Upravit přihlášku" }).click()
  await portal.getByRole("button", { name: "Vybrat spolubydlící" }).click()
  await picker.getByPlaceholder("Hledat účastníka…").fill("Eva")
  await picker.getByRole("checkbox", { name: /Eva Nováková/ }).click()
  await picker.getByRole("button", { name: "Použít výběr" }).click()
  await portal.getByLabel("Telefon").fill("+420 731 987 654")
  await portal.getByRole("button", { name: "Zkontrolovat změny" }).click()
  const review = portal.getByRole("dialog", { name: "Kontrola změn přihlášky" })
  await expect(review.getByText("Spolubydlící")).toBeVisible()
  await expect(review.getByText("Eva Nováková").last()).toBeVisible()
  await expect(review.getByText("Telefon")).toBeVisible()
  await review.getByRole("button", { name: "Potvrdit změnu" }).click()
  await expect(portal.getByText("Změna je uložená.")).toBeVisible()
  await openDetails(portal)
  await expect(
    portal.getByRole("list", { name: "Vybraní spolubydlící" }).getByText("Eva Nováková"),
  ).toBeVisible()
  await expect(portal.getByRole("button", { name: "Upravit výběr" })).toHaveCount(0)

  // Saved: a reload shows the choice.
  await portal.reload()
  await openDetails(portal)
  await expect(
    portal.getByRole("list", { name: "Vybraní spolubydlící" }).getByText("Eva Nováková"),
  ).toBeVisible()
  await expect(portal.getByRole("button", { name: "Upravit výběr" })).toHaveCount(0)
  await portal.getByRole("link", { name: "Upravit přihlášku" }).click()
  await expect(portal.getByRole("button", { name: "Upravit výběr" })).toBeVisible()
  await participant.close()

  // The organizer sees it at once, without approving anything.
  await page.goto(
    `/organizations/${event.organizationId}/events/${event.eventId}/registrations/${ids.jana}`,
  )
  await expect(page.getByText("Přání na spolubydlící")).toBeVisible()
  await expect(page.getByText("Eva Nováková")).toBeVisible()
})
