import { expect, type Frame, type Locator, type Page } from "@playwright/test"

/** The steps of the public registration form (S5-T03), in order. */
export const REGISTRATION_STEPS = [
  "Termíny",
  "Účastník a kontakt",
  "Doplňující údaje",
  "Souhrn a odeslání",
] as const
type RegistrationStep = (typeof REGISTRATION_STEPS)[number]

/** „Pokračovat“ from one step of the registration to a later one, checking each step opens. */
export async function toRegistrationStep(page: Page, from: RegistrationStep, to: RegistrationStep) {
  for (
    let index = REGISTRATION_STEPS.indexOf(from) + 1;
    index <= REGISTRATION_STEPS.indexOf(to);
    index++
  ) {
    await page.getByRole("button", { name: "Pokračovat" }).click()
    await expect(
      page.getByRole("heading", { level: 2, name: REGISTRATION_STEPS[index] }),
    ).toBeVisible()
  }
}

/** On from the current step to the summary, then „Odeslat přihlášku“. */
export async function sendRegistration(page: Page, from: RegistrationStep) {
  await toRegistrationStep(page, from, "Souhrn a odeslání")
  await page.getByRole("button", { name: "Odeslat přihlášku" }).click()
}

/** Picks a `yyyy-MM-dd` date in the app's DatePicker behind `field`. */
export async function pickDate(
  page: Page,
  field: Locator,
  date: string,
  { pace = "normal" }: { pace?: "normal" | "quick" } = {},
) {
  const [year, month, day] = date.split("-").map(Number)
  await field.click()
  // A closing popover lingers during its animation; use the open one.
  const calendar = page.locator('[data-slot="popover-content"][data-state="open"]')
  const yearSelect = calendar.getByRole("combobox", { name: "Vyberte rok" })
  const monthSelect = calendar.getByRole("combobox", { name: "Vyberte měsíc" })
  if (pace === "normal" || (await yearSelect.inputValue()) !== String(year)) {
    await yearSelect.selectOption(String(year))
  }
  if (
    pace === "normal" ||
    (await monthSelect.evaluate((element) => (element as HTMLSelectElement).selectedIndex)) !==
      month! - 1
  ) {
    await monthSelect.selectOption({ index: month! - 1 })
  }
  await calendar.locator(`button[data-day="${day}. ${month}. ${year}"]`).click()
}

/** The value next to a label in a description list (`<dt>`/`<dd>`). */
export function definition(scope: Page | Frame | Locator, term: string) {
  return scope
    .locator("dt")
    .filter({ hasText: new RegExp(`^${term}$`) })
    .locator("xpath=following-sibling::dd[1]")
}

/**
 * Správa akce → Detail účastníka → Upravit přihlášku (F10-1): opens the
 * organizer's edit, lets `edit` fill the form, confirms the review and waits
 * for the detail again. Returns nothing until the change is saved.
 */
export async function editAsOrganizer(page: Page, edit: () => Promise<void>) {
  await page.getByRole("link", { name: "Upravit přihlášku" }).click()
  await expect(page.getByRole("heading", { name: "Upravit přihlášku", level: 1 })).toBeVisible()
  await edit()
  await page.getByRole("button", { name: "Zkontrolovat změny" }).click()
  const review = page.getByRole("dialog", { name: /Kontrola změn přihlášky|Odhlášení/ })
  await review.getByRole("button", { name: /Potvrdit/ }).click()
  await expect(page.getByRole("link", { name: "Upravit přihlášku" })).toBeVisible()
}

/**
 * Přihláška na akci (S5-03): the transport each way, required on the form.
 * Shared both ways unless told.
 */
export async function chooseTransport(
  scope: Page | Locator,
  { there = "Společná doprava", back = "Společná doprava" }: { there?: string; back?: string } = {},
) {
  await scope
    .getByRole("radiogroup", { name: "Doprava tam" })
    .getByRole("radio", { name: there })
    .check()
  await scope
    .getByRole("radiogroup", { name: "Doprava zpět" })
    .getByRole("radio", { name: back })
    .check()
}
