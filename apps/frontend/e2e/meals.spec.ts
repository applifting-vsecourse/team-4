import { readFile } from "node:fs/promises"
import { expect, test } from "@playwright/test"

import { newParticipant, register, setUpEvent, type TermSpec } from "./support/api"
import { closeDb, decideTerms } from "./support/db"

// Správa akce → Stravování: the CSV export holds the day counts the table
// shows, for the selected event and term, and nothing about the people.

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

const terms: TermSpec[] = [
  { label: "Turnus 1", startDate: inDays(10), endDate: inDays(12), priceMinor: 100000 },
]
const rooms = [{ label: "Chatka", baseBeds: 4, terms: [0] }]

test.afterAll(closeDb)

test("the CSV export holds the table's daily counts and no personal data", async ({ page }) => {
  const event = await setUpEvent(page.request, { terms, rooms, isPremium: true })
  const anna = newParticipant("Anna")
  const petr = { ...newParticipant("Petr"), lastName: "Svoboda" }
  const annaRegistration = await register(page.request, event.publicId, anna, event.termIds, {
    needs: { hasNoDietRestriction: true },
  })
  const petrRegistration = await register(page.request, event.publicId, petr, event.termIds, {
    needs: {
      diet: ["vegetarian", "lactose_free"],
      dietNote: "Alergie na ořechy",
      health: "Astma",
    },
  })
  await decideTerms(annaRegistration.id, "confirmed")
  await decideTerms(petrRegistration.id, "confirmed")

  await page.goto(`/organizations/${event.organizationId}/events/${event.eventId}/meals`)
  const table = page.getByRole("region", { name: "Tabulka stravování po dnech" })
  await expect(table.getByRole("row")).toHaveCount(4)
  const notes = page.getByRole("region", { name: "Poznámky ke stravě" })
  await expect(notes.getByRole("row")).toHaveCount(2)
  const noteRow = notes.getByRole("row").nth(1)
  await expect(noteRow.getByRole("link", { name: "Petr Svoboda" })).toHaveAttribute(
    "href",
    new RegExp(`/registrations/${petrRegistration.id}#strava$`),
  )
  await expect(noteRow.getByText("VEG + BLK")).toBeVisible()
  await expect(noteRow.getByText("Alergie na ořechy")).toBeVisible()

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportovat CSV" }).click(),
  ])
  await expect(page.getByText(/se stahuje/)).toBeVisible()

  const slug = event.name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  expect(download.suggestedFilename()).toBe(
    `stravovani-${slug}-turnus-1-${terms[0]!.startDate}.csv`,
  )

  const csv = await readFile(await download.path(), "utf8")
  expect(csv.startsWith("\uFEFF")).toBe(true)
  const [header, ...days] = csv.slice(1).trimEnd().split("\r\n")
  expect(header).toBe("Akce;Termín;Datum;Základní strava;Vegetariánská + Bezlaktózová;Celkem osob")
  expect(days).toEqual(
    [10, 11, 12].map((offset) => `${event.name};Turnus 1;${inDays(offset)};1;1;2`),
  )
  expect(csv).not.toMatch(/Anna|Petr|Nováková|Svoboda|ořechy|Astma|@/)
})
