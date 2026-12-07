import { expect, test, type Page } from "@playwright/test"

import {
  newParticipant,
  register,
  setHardAttribute,
  setUpEvent,
  type OpenEvent,
  type TermSpec,
} from "./support/api"
import { closeDb } from "./support/db"
import { editAsOrganizer } from "./support/ui"

// Přihlášky → Vyhodnocení (S3-01): the proposal of a term with its queues and
// order, recalculated on request in the manual mode and on its own after a
// change in the automatic mode, with the evidence of every run. Nothing here
// confirms anybody. Gender is the hard attribute of the event.

const terms: TermSpec[] = [
  { label: "1. turnus", startDate: "2027-07-01", endDate: "2027-07-07", priceMinor: 100000 },
  { label: "2. turnus", startDate: "2027-07-08", endDate: "2027-07-14", priceMinor: 100000 },
]
// Two beds in the first term: one room, so one gender only.
const rooms = [{ label: "Chatka", baseBeds: 2, terms: [0, 1] }]

test.afterAll(closeDb)

const evaluationUrl = (event: OpenEvent) =>
  `/organizations/${event.organizationId}/events/${event.eventId}/registrations?view=evaluation`

const orderRow = (page: Page, name: string) =>
  page.getByRole("tabpanel").getByRole("row").filter({ hasText: name }).first()

const startEvaluation = (page: Page) =>
  page
    .getByRole("button", { name: /^(Vytvořit návrh|Přepočítat)$/ })
    .first()
    .click()

async function setUp(page: Page) {
  const event = await setUpEvent(page.request, { terms, rooms })
  await setHardAttribute(page.request, event, "gender")
  for (const [name, gender] of [
    ["Tereza", "female"],
    ["Jana", "female"],
    ["Petr", "male"],
    ["Alex", "undisclosed"],
  ] as const) {
    await register(page.request, event.publicId, newParticipant(name), event.termIds, { gender })
  }
  return event
}

test("the manual mode evaluates a term only on request, with queues, reasons and the way back", async ({
  page,
}) => {
  const event = await setUp(page)

  // Nastavení → Automatizace: the manual mode is kept after a reload.
  await page.goto(`/organizations/${event.organizationId}/events/${event.eventId}/settings`)
  await page.getByRole("tab", { name: "Automatizace" }).click()
  const automation = page.getByRole("region", { name: "Automatizace" })
  const automaticEvaluation = automation.getByRole("switch", {
    name: "Automaticky vyhodnocovat účast",
  })
  await automaticEvaluation.uncheck()
  await automation.getByRole("button", { name: "Uložit automatizaci" }).click()
  await expect(page.getByText("Automatizace byla uložena.")).toBeVisible()
  await page.reload()
  await page.getByRole("tab", { name: "Automatizace" }).click()
  await expect(
    page.getByRole("switch", { name: "Automaticky vyhodnocovat účast" }),
  ).not.toBeChecked()

  await page.goto(evaluationUrl(event))
  await expect(page.getByText("Návrh zatím není vytvořen")).toBeVisible()
  await expect(page.getByRole("alert")).toContainText(
    "Návrh doporučí, koho přijmout podle kapacity a pravidel. Účast potvrdíte vy.",
  )
  await expect(orderRow(page, "Tereza")).toContainText("Čeká na rozhodnutí")
  await expect(page.getByRole("columnheader", { name: "Návrh" })).toHaveCount(0)
  await expect(page.getByRole("columnheader", { name: "Navržení k přijetí" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Potvrdit navržené", exact: true })).toHaveCount(0)

  await page.getByRole("button", { name: "Vytvořit návrh" }).click()
  await expect(page.getByText("Aktuální návrh", { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole("columnheader", { name: "Navržení k přijetí" })).toBeVisible()

  // Two women fill the only room; the man has no free bed of his value, and
  // the undisclosed answer needs a manual determination.
  await expect(orderRow(page, "Tereza")).toContainText("Vhodný")
  await expect(orderRow(page, "Jana")).toContainText("Vhodný")
  await expect(orderRow(page, "Petr")).toContainText("Neubytovatelný")
  await expect(orderRow(page, "Alex")).toContainText("Ruční určení")
  await expect(page.getByRole("tab", { name: "Ruční určení (1)" })).toBeVisible()
  // Nobody is confirmed by the evaluation.
  await expect(orderRow(page, "Tereza")).toContainText("Čeká na rozhodnutí")

  // The queue of men, then a detail and back to the same term and queue.
  await page.getByRole("tab", { name: /^Muž/ }).click()
  await expect(page).toHaveURL(/queue=male/)
  await orderRow(page, "Petr").getByRole("link").click()
  await expect(page).toHaveURL(/fromQueue=male/)
  await page
    .getByRole("navigation", { name: /drobečk|breadcrumb/i })
    .getByRole("link", { name: "Přihlášky" })
    .click()
  await expect(page.getByRole("tab", { name: /^Muž/ })).toHaveAttribute("data-state", "active")
  await expect(page.getByRole("tab", { name: "1. turnus" })).toHaveAttribute("data-state", "active")

  // The run's evidence.
  await page.getByRole("button", { name: "Doklad" }).first().click()
  const evidence = page.getByRole("dialog", { name: "Doklad vyhodnocení" })
  await expect(evidence).toContainText("Chatka")
  await expect(evidence).toContainText("highs-phase1/1")
})

test("the automatic mode makes a changed proposal stale and evaluates it again on its own", async ({
  page,
}) => {
  const event = await setUp(page)
  await page.goto(evaluationUrl(event))
  await page.getByRole("tab", { name: "2. turnus" }).click()
  await startEvaluation(page)
  await expect(page.getByText("Aktuální návrh", { exact: true })).toBeVisible({ timeout: 20_000 })

  await register(page.request, event.publicId, newParticipant("Eva"), [event.termIds[1]!], {
    gender: "female",
  })
  await page.reload()
  await expect(page.getByText("Neaktuální návrh", { exact: true })).toBeVisible()
  // About 10 s after the last change the term is evaluated again, by the system.
  await expect(page.getByText("Aktuální návrh", { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(orderRow(page, "Eva")).toContainText("Neubytovatelný")
  await expect(page.getByText("Automaticky").first()).toBeVisible()
})

test("the organizer determines the accommodation from the order and the detail; a new answer cancels it", async ({
  page,
}) => {
  const event = await setUp(page)
  await page.goto(evaluationUrl(event))
  await startEvaluation(page)
  await expect(orderRow(page, "Alex")).toContainText("Ruční určení", { timeout: 20_000 })

  // From the order: Alex counts as Muž for every term, the answer stays.
  await page.getByRole("button", { name: /^Akce: Alex/ }).click()
  await page.getByRole("menuitem", { name: "Určit ubytování" }).click()
  const dialog = page.getByRole("dialog", { name: "Určit ubytování" })
  await expect(dialog).toContainText("Nechci uvést")
  await dialog.getByRole("button", { name: "Uložit určení" }).click()
  await expect(dialog.getByText("Uveďte důvod.")).toBeVisible()
  await dialog.getByRole("combobox").click()
  await page.getByRole("option", { name: "Muž" }).click()
  await dialog.getByLabel("Důvod").fill("Domluva s rodiči")
  await dialog.getByRole("button", { name: "Uložit určení" }).click()
  await expect(dialog).toBeHidden()

  // The term's inputs changed: the proposal is evaluated again on its own.
  await expect(orderRow(page, "Alex")).toContainText("Určeno: Muž", { timeout: 30_000 })
  await expect(orderRow(page, "Alex")).not.toContainText("Ruční určení", { timeout: 30_000 })
  await expect(page.getByRole("tab", { name: /Ruční určení/ })).toHaveCount(0)

  // The detail shows the determination and its record, without the F64 notice.
  await orderRow(page, "Alex").getByRole("link").click()
  await expect(page.getByText("Ubytovat jako", { exact: true })).toBeVisible()
  await expect(page.getByText("Muž, všechny termíny", { exact: true })).toBeVisible()
  await expect(page.getByText("Ubytování je potřeba určit ručně")).toBeHidden()
  await page.getByRole("tab", { name: "Historie" }).click()
  const history = page
    .getByText("Historie vyhodnocení")
    .locator("xpath=ancestor::*[@data-slot='card'][1]")
  await expect(history).toContainText("Odpověď Nechci uvést → ubytovat jako Muž")
  await expect(history).toContainText("Důvod: Domluva s rodiči")

  // Changed from the detail: a second record.
  await page.getByRole("tab", { name: "Pobyt" }).click()
  await page.getByRole("button", { name: "Změnit určení" }).click()
  const change = page.getByRole("dialog", { name: "Změnit určení ubytování" })
  await change.getByRole("combobox").click()
  await page.getByRole("option", { name: "Žena" }).click()
  await change.getByLabel("Důvod").fill("Oprava po hovoru")
  await change.getByRole("button", { name: "Uložit určení" }).click()
  await expect(page.getByText("Žena, všechny termíny", { exact: true })).toBeVisible()
  await page.getByRole("tab", { name: "Historie" }).click()
  await expect(history.getByRole("listitem")).toHaveCount(2)

  // A corrected answer cancels it: the notice and "Určit ubytování" are back.
  await editAsOrganizer(page, async () => {
    await page.getByRole("radio", { name: "Jiná odpověď" }).check()
  })
  await page.getByRole("tab", { name: "Historie" }).click()
  await expect(history.getByRole("listitem")).toHaveCount(2)
  await page.getByRole("tab", { name: "Pobyt" }).click()
  await expect(page.getByText("Ubytování je potřeba určit ručně")).toBeVisible()
  await expect(page.getByRole("button", { name: "Určit ubytování" })).toBeVisible()
  // The terms follow: the old place is not shown, the new evaluation needs a determination.
  const termsCard = page
    .locator('[data-slot="card"]')
    .filter({ has: page.locator('[data-slot="card-title"]', { hasText: /^Termíny$/ }) })
  await expect(termsCard).toContainText("Ruční určení", { timeout: 30_000 })
})

// S4-01: switching the term or the queue keeps the organizer's place on the
// page; the URL keeps the choice for a refresh and for Back/Forward.
test("switching the term and the queue keeps the scroll position and the URL restores them", async ({
  page,
}) => {
  const event = await setUp(page)
  await page.setViewportSize({ width: 1280, height: 500 })
  await page.goto(evaluationUrl(event))
  const termTabs = page.getByRole("tablist", { name: "Termín" })
  // Both terms evaluated, so both render the same kind of content.
  for (const term of ["2. turnus", "1. turnus"]) {
    await termTabs.getByRole("tab", { name: term }).click()
    await startEvaluation(page)
    await expect(page.getByText("Aktuální návrh", { exact: true })).toBeVisible({ timeout: 20_000 })
  }
  const scrollY = () => page.evaluate(() => window.scrollY)

  // The term: its tabs scrolled to the top of the window stay there.
  await termTabs.evaluate((tabs) => tabs.scrollIntoView({ block: "start" }))
  const atTerms = await scrollY()
  expect(atTerms).toBeGreaterThan(0)
  await termTabs.getByRole("tab", { name: "2. turnus" }).click()
  await expect(page).toHaveURL(new RegExp(`evaluationTerm=${event.termIds[1]}`))
  await expect(orderRow(page, "Petr")).toBeVisible()
  expect(await scrollY()).toBe(atTerms)

  // The queue: far below the top of the page, it stays in view.
  await page.evaluate(() => window.scrollTo(0, 0))
  const queueTabs = page.getByRole("tablist", { name: "Fronta" })
  await expect(queueTabs).not.toBeInViewport()
  await queueTabs.evaluate((tabs) => tabs.scrollIntoView({ block: "center" }))
  const atQueues = await scrollY()
  await queueTabs.getByRole("tab", { name: /^Muž/ }).click()
  await expect(page).toHaveURL(/queue=male/)
  await expect(queueTabs.getByRole("tab", { name: /^Muž/ })).toHaveAttribute("data-state", "active")
  await expect(queueTabs).toBeInViewport()
  expect(await scrollY()).toBe(atQueues)

  // Back steps through the selections: the queue, then the term; Forward returns.
  await page.goBack()
  await expect(page).not.toHaveURL(/queue=/)
  await expect(queueTabs.getByRole("tab", { name: /^Celý termín/ })).toHaveAttribute(
    "data-state",
    "active",
  )
  await page.goBack()
  await expect(termTabs.getByRole("tab", { name: "1. turnus" })).toHaveAttribute(
    "data-state",
    "active",
  )
  await page.goForward()
  await page.goForward()
  await expect(termTabs.getByRole("tab", { name: "2. turnus" })).toHaveAttribute(
    "data-state",
    "active",
  )
  await expect(queueTabs.getByRole("tab", { name: /^Muž/ })).toHaveAttribute("data-state", "active")

  // A refresh restores the term and the queue.
  await page.reload()
  await expect(termTabs.getByRole("tab", { name: "2. turnus" })).toHaveAttribute(
    "data-state",
    "active",
  )
  await expect(queueTabs.getByRole("tab", { name: /^Muž/ })).toHaveAttribute("data-state", "active")

  // Back from a detail and Forward again.
  await orderRow(page, "Petr").getByRole("link").click()
  await expect(page).toHaveURL(/registrations\/[0-9a-f-]{36}/)
  await page.goBack()
  await expect(termTabs.getByRole("tab", { name: "2. turnus" })).toHaveAttribute(
    "data-state",
    "active",
  )
  await expect(queueTabs.getByRole("tab", { name: /^Muž/ })).toHaveAttribute("data-state", "active")
  await page.goForward()
  await expect(page).toHaveURL(/registrations\/[0-9a-f-]{36}/)
})

// S3-02: the organizer confirms the suitable of the current proposal at once,
// sees the others untouched, and decides one person on their own.
test("the organizer confirms the proposal of a term, then decides one person", async ({ page }) => {
  const event = await setUp(page)
  await page.goto(evaluationUrl(event))
  await startEvaluation(page)
  await expect(page.getByText("Aktuální návrh", { exact: true })).toBeVisible({ timeout: 20_000 })

  // Before: the term, the count and the people in the batch.
  await page.getByRole("button", { name: "Potvrdit navržené (2)" }).click()
  const dialog = page.getByRole("dialog", { name: "Potvrdit navržené" })
  await expect(dialog).toContainText("1. turnus")
  await expect(dialog.getByRole("listitem")).toHaveText([/Tereza/, /Jana/])
  await dialog.getByRole("button", { name: "Potvrdit 2 účasti" }).click()
  await expect(page.getByText("Potvrzeno 2 účasti v termínu 1. turnus.")).toBeVisible()

  // The confirmed leave the order; the others stay as they were, in the other term too.
  await expect(orderRow(page, "Tereza")).toHaveCount(0)
  await expect(orderRow(page, "Petr")).toContainText("Čeká na rozhodnutí")
  await page.getByRole("tab", { name: "2. turnus" }).click()
  await expect(orderRow(page, "Tereza")).toContainText("Čeká na rozhodnutí")

  // One person: the room is full, so the decision is explained and nothing is saved.
  await page.getByRole("tab", { name: "1. turnus" }).click()
  await page.getByRole("button", { name: "Akce: Petr" }).click()
  await page.getByRole("menuitem", { name: "Potvrdit účast" }).click()
  const decision = page.getByRole("dialog", { name: "Potvrdit účast" })
  await decision.getByRole("button", { name: "Potvrdit účast" }).click()
  await expect(decision.getByText("Účast nebyla potvrzena", { exact: true })).toBeVisible()
  await decision.getByRole("button", { name: "Zavřít" }).click()
  await expect(orderRow(page, "Petr")).toContainText("Čeká na rozhodnutí")

  // Waitlisting needs no room and no value.
  await page.getByRole("button", { name: "Akce: Petr" }).click()
  await page.getByRole("menuitem", { name: "Zařadit mezi náhradníky" }).click()
  await page
    .getByRole("dialog", { name: "Zařadit mezi náhradníky" })
    .getByRole("button", { name: "Zařadit mezi náhradníky" })
    .click()
  await expect(orderRow(page, "Petr")).toContainText("Náhradník")

  // The history of the registration shows the decisions.
  await orderRow(page, "Petr").getByRole("link").click()
  await page.getByRole("tab", { name: "Historie" }).click()
  await expect(page.getByText("Čeká na rozhodnutí organizátora → Náhradník")).toBeVisible()
})
