import { expect, test } from "@playwright/test"

// Paper is always light, and printing never changes the theme on the screen.
// Chromium reports a light system theme while it prints. Playwright's own
// colour scheme would hide that, so the browser itself prefers dark here.
test.use({
  colorScheme: null,
  launchOptions: { args: ["--blink-settings=preferredColorScheme=0"] },
})

for (const theme of ["system", "dark"]) {
  test(`with the ${theme} theme, a dark page stays dark while it prints light`, async ({
    page,
  }) => {
    await page.addInitScript((value) => window.localStorage.setItem("theme", value), theme)
    await page.goto("/")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    const root = page.locator("html")
    await expect(root).toHaveClass("dark")

    await page.evaluate(() => {
      const root = document.documentElement
      new MutationObserver(() => {
        if (!root.classList.contains("dark")) root.dataset.themeChanged = "true"
      }).observe(root, { attributeFilter: ["class"] })
    })
    await page.pdf()
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)))
    await expect(root).toHaveClass("dark")
    await expect(root).not.toHaveAttribute("data-theme-changed")

    const readColors = () =>
      page.evaluate(() => {
        const body = getComputedStyle(document.body)
        const { colorScheme } = getComputedStyle(document.documentElement)
        return { background: body.backgroundColor, text: body.color, colorScheme }
      })
    await page.emulateMedia({ media: "print" })
    const paper = await readColors()
    await page.emulateMedia({ media: "screen" })
    await page.evaluate(() => window.localStorage.setItem("theme", "light"))
    await page.addInitScript(() => window.localStorage.setItem("theme", "light"))
    await page.reload()
    await expect(root).toHaveClass("light")
    expect(paper).toEqual(await readColors())
  })
}
