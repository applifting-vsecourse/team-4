import { randomUUID } from "node:crypto"
import { expect, test } from "@playwright/test"

import {
  API_URL,
  confirm,
  newParticipant,
  register,
  setUpEvent,
  uniqueSuffix,
  type TermSpec,
} from "./support/api"
import { closeDb, registrationIdOf } from "./support/db"

// The Free limits as the organizer sees them: the event's confirmed people in
// Vyhodnocení, the organization's events in Tarif a platby, and the refused
// fourth event offering Premium without losing the form.

const terms: TermSpec[] = [
  { label: "Turnus 1", startDate: "2027-07-01", endDate: "2027-07-07", priceMinor: 100000 },
]

test.afterAll(closeDb)

test("Free shows its use, and the fourth event is refused with the Premium offer", async ({
  page,
}) => {
  const event = await setUpEvent(page.request, {
    terms,
    rooms: [{ label: "Chatka", baseBeds: 2, terms: [0] }],
  })
  const participant = newParticipant("Tereza")
  await register(page.request, event.publicId, participant, event.termIds)
  const evaluation = `/organizations/${event.organizationId}/events/${event.eventId}/registrations?view=evaluation`

  await page.goto(evaluation)
  await expect(page.getByText("Potvrzení účastníci ve Free")).toBeVisible()
  await expect(page.getByText("0 z 25")).toBeVisible()
  await confirm(page.request, event, event.termIds[0]!, await registrationIdOf(participant.email))
  await page.reload()
  await expect(page.getByText("1 z 25")).toBeVisible()

  const settings = `/organizations/${event.organizationId}/settings`
  await page.goto(settings)
  await expect(page.getByRole("heading", { name: "Využití Free" })).toBeVisible()
  await expect(page.getByText("1 ze 3")).toBeVisible()

  for (let index = 0; index < 2; index++) {
    const created = await page.request.post(
      `${API_URL}/organizations/${event.organizationId}/events`,
      {
        data: {
          submissionKey: randomUUID(),
          name: `Víkend ${uniqueSuffix()}`,
          description: "Víkend v lese.",
          location: "Chata Javor",
        },
        headers: { Origin: new URL(page.url()).origin },
      },
    )
    expect(created.status()).toBe(201)
  }
  await page.reload()
  await expect(page.getByText("3 ze 3")).toBeVisible()
  await expect(page.getByText(/Limit akcí je vyčerpaný/)).toBeVisible()

  await page.goto(`/organizations/${event.organizationId}/events/new`)
  await page.getByLabel("Název akce").fill("Podzimní víkend")
  await page.getByLabel("Místo").fill("Chata Javor, Hlinsko")
  await page.getByLabel("Popis").fill("Víkend v lese pro starší oddíly.")
  await page.getByRole("button", { name: "Vytvořit akci" }).click()
  await expect(page.getByText(/Ve Free lze vytvořit nejvýše 3 akce/)).toBeVisible()

  const offer = page.getByRole("button", { name: "Přejít na Premium" })
  await offer.click()
  const dialog = page.getByRole("dialog", { name: "Limit akcí ve Free je vyčerpaný" })
  await expect(dialog.getByRole("link", { name: /Vybrat tarif/ })).toHaveAttribute(
    "target",
    "_blank",
  )
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(offer).toBeFocused()
  await expect(page.getByLabel("Název akce")).toHaveValue("Podzimní víkend")
})
