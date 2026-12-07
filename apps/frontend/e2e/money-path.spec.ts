import { test } from "@playwright/test"

import { closeDb, decideTerms, registrationIdOf } from "./support/db"
import { contextOptions, endDemo, expect, step, type } from "./support/demo"
import {
  chooseTransport,
  definition,
  pickDate,
  sendRegistration,
  toRegistrationStep,
} from "./support/ui"

// The money path end to end, through the real UI, API and database: an
// organizer prepares an event with one bed, two participants register and
// wait for the decision, one gets the bed and one is waitlisted, and recorded
// payments settle the debt.
//
// `pnpm frontend demo` runs this as a guided walkthrough (see support/demo.ts).

const run = Date.now().toString(36)
const organizer = {
  name: "Eva Pořadatelka",
  email: `eva-${run}@example.test`,
  password: "demo-heslo-123",
}

test.afterAll(closeDb)

test("an organizer opens an event, participants register and payments settle the debt", async ({
  page,
  browser,
}) => {
  // Each window is loaded before its first step, which waits on its caption.
  await page.goto("/signup")
  await step(page, "1 · Pořadatelka si založí účet a organizaci", async () => {
    await type(page.getByLabel("Jméno"), organizer.name)
    await type(page.getByLabel("E-mail"), organizer.email)
    await type(page.getByLabel("Heslo"), organizer.password)
    await page.getByRole("button", { name: "Zaregistrovat se" }).click()

    await page.getByRole("link", { name: "Založit organizaci" }).click()
    await type(page.getByLabel("Název organizace"), `Skautský oddíl Rosa ${run}`)
    await page.getByRole("button", { name: "Založit organizaci" }).click()
    await expect(page.getByRole("heading", { name: "Akce a turnusy", level: 1 })).toBeVisible()
  })

  await step(page, "2 · Vytvoří akci", async () => {
    await page.getByRole("link", { name: "Nová akce" }).click()
    await type(page.getByLabel("Název akce"), "Letní tábor Rosa")
    await type(page.getByLabel("Místo"), "Tábořiště Hrachov")
    await type(page.getByLabel("Popis"), "Dva týdny v lesích pro děti od 7 do 12 let.")
    await page.getByRole("button", { name: "Vytvořit akci" }).click()
    await expect(page.getByRole("heading", { name: "Letní tábor Rosa", level: 1 })).toBeVisible()
  })

  await step(page, "3 · Přidá turnus s cenou", async () => {
    await page
      .getByRole("navigation", { name: "Navigace organizace a akce" })
      .getByRole("link", { name: "Nastavení" })
      .click()
    // Both pages offer "Přidat termín", so wait for and target the settings section.
    await expect(page.getByRole("heading", { name: "Termíny a ceny" })).toBeVisible()
    await page
      .getByRole("region", { name: "Termíny a ceny" })
      .getByRole("button", { name: "Přidat termín" })
      .click()
    const dialog = page.getByRole("dialog", { name: "Nový termín" })
    await type(dialog.getByLabel("Označení"), "1. turnus")
    await pickDate(page, dialog.getByLabel("Začátek"), "2027-07-04")
    await pickDate(page, dialog.getByLabel("Konec"), "2027-07-17")
    await type(dialog.getByLabel("Cena (Kč)"), "4500")
    await dialog.getByRole("button", { name: "Uložit termín" }).click()
    await expect(page.getByRole("cell", { name: "4. 7. – 17. 7. 2027" })).toBeVisible()
  })

  await step(page, "4 · Vyplní účet pro platby", async () => {
    await page.getByRole("tab", { name: "Platby" }).click()
    await type(page.getByLabel("Číslo účtu"), "2000145399")
    await type(page.getByLabel("Kód banky"), "0800")
    await type(page.getByLabel("Počet dní do připomenutí platby"), "14")
    await page.getByRole("button", { name: "Uložit platební nastavení" }).click()
    await page.getByRole("tab", { name: "Akce" }).click()
    await expect(
      page.getByText("Číslo účtu a počet dní do připomenutí platby – splněno"),
    ).toBeVisible()
  })

  await step(page, "5 · Přidá chatku s jedním lůžkem", async () => {
    await page.getByRole("link", { name: "Ubytování" }).first().click()
    await page.getByRole("tab", { name: "Pokoje a kapacity" }).click()
    await page.getByRole("button", { name: "Přidat pokoj" }).click()
    const dialog = page.getByRole("dialog", { name: "Nový pokoj" })
    await type(dialog.getByLabel("Označení"), "Chatka Sova")
    const term = dialog.getByRole("group", { name: /1\. turnus/ })
    await type(term.getByLabel("Základní lůžka"), "1")
    await type(term.getByLabel("Přistýlky"), "0")
    await dialog.getByRole("button", { name: "Uložit" }).click()
    await page.getByRole("tab", { name: "Obsazenost" }).click()
    const firstTerm = page.getByRole("region", { name: "Termín 1. turnus" })
    await expect(firstTerm).toContainText("0 potvrzených z kapacity 1")
    await expect(firstTerm).toContainText("Náhradníci mimo kapacitu: 0")
  })

  const publicUrl = await step(page, "6 · Otevře přihlašování a sdílí odkaz", async () => {
    await page.getByRole("link", { name: "Nastavení" }).first().click()
    await page.getByRole("tab", { name: "Akce" }).click()
    await page.getByRole("button", { name: "Otevřít přihlašování" }).click()
    await expect(page.getByText("Přihlašování otevřeno", { exact: true })).toBeVisible()
    return page.getByLabel("Odkaz na přihlášku").inputValue()
  })

  // Participants are anonymous visitors in their own browser.
  const visitorContext = await browser.newContext(contextOptions)
  const visitor = await visitorContext.newPage()
  await visitor.goto(publicUrl)

  const register = async (firstName: string, lastName: string, email: string) => {
    await visitor.goto(publicUrl)
    await visitor.getByRole("checkbox", { name: /1\. turnus/ }).check()
    await toRegistrationStep(visitor, "Termíny", "Účastník a kontakt")
    await type(visitor.getByLabel("Jméno"), firstName)
    await type(visitor.getByLabel("Příjmení"), lastName)
    await type(visitor.getByLabel("E-mail"), email)
    await type(visitor.getByLabel("Telefon"), "+420 777 123 456")
    await toRegistrationStep(visitor, "Účastník a kontakt", "Doplňující údaje")
    await chooseTransport(visitor)
    await sendRegistration(visitor, "Doplňující údaje")
    return visitor.getByRole("region", { name: "Přihláška je uložená" })
  }

  const anna = `anna-${run}@example.test`
  const petr = `petr-${run}@example.test`

  await step(visitor, "7 · Anna se přihlásí a čeká na rozhodnutí pořadatelky", async () => {
    const result = await register("Anna", "Nováková", anna)
    await expect(result.getByText("Čeká na rozhodnutí organizátora")).toBeVisible()
    await expect(result.getByText(/Zatím nic neplaťte/)).toBeVisible()
  })

  await step(visitor, "8 · Petr se přihlásí a také čeká", async () => {
    const result = await register("Petr", "Svoboda", petr)
    await expect(result.getByText("Čeká na rozhodnutí organizátora")).toBeVisible()
  })

  // Until the term evaluation offers the decision (S3-01), it is made in the data.
  await step(page, "9 · Pořadatelka potvrdí Annu, Petr bude náhradník", async () => {
    await decideTerms(await registrationIdOf(anna), "confirmed")
    await decideTerms(await registrationIdOf(petr), "waitlisted")
  })

  await step(page, "10 · Pořadatelka vidí obsazenost a obě přihlášky", async () => {
    await page.getByRole("link", { name: "Ubytování" }).first().click()
    // The page may show the counts cached when the room was saved: a suspense
    // query counts as fresh for a second, and the test gets here faster than
    // any person. Aktualizovat is how the organizer reloads them.
    const occupancy = page.getByRole("region", { name: "Obsazenost po termínech" })
    await occupancy.getByRole("button", { name: "Aktualizovat" }).click()
    const termCard = occupancy.getByRole("region", { name: "Termín 1. turnus" })
    await expect(termCard).toContainText("1 potvrzený z kapacity 1")
    await expect(termCard).toContainText("Náhradníci mimo kapacitu: 1")

    await page.getByRole("link", { name: "Přihlášky" }).first().click()
    await expect(page.getByRole("link", { name: /^Přihláška/ })).toHaveCount(2)
    await expect(page.getByRole("row", { name: /Anna Nováková/ })).toContainText("K doplacení")
  })

  const recordPayment = async (amount: string) => {
    await page.getByRole("tab", { name: "Platby" }).click()
    await page.getByRole("button", { name: "Zaznamenat platbu" }).click()
    const dialog = page.getByRole("dialog", { name: "Zaznamenat platbu" })
    await type(dialog.getByLabel("Přijatá částka (Kč)"), amount)
    await dialog.getByRole("button", { name: "Uložit platbu" }).click()
    await expect(dialog).toBeHidden()
  }

  await step(page, "11 · Zapíše Anně zálohu 2 000 Kč", async () => {
    await page.getByRole("link", { name: "Přihláška Anna Nováková" }).click()
    await recordPayment("2000")
    await expect(definition(page, "Zbývá zaplatit")).toHaveText("2 500 Kč")
  })

  await step(page, "12 · Doplatek 2 500 Kč vyrovná dluh", async () => {
    await recordPayment("2500")
    await expect(definition(page, "Zbývá zaplatit")).toHaveText("0 Kč")
    await expect(definition(page, "Zaplaceno")).toHaveText("4 500 Kč")
  })

  await endDemo(page)

  await visitorContext.close()
})
