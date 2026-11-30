import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { apiUrl, failOn } from "@/screens/msw"
import {
  AT_1440,
  AT_1920,
  fitsTheWindow,
  organizerBackend,
  screenMeta,
  showsHeading,
} from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { ORGANIZER } from "@/features/auth/fixtures/session"
import { organizationsSchema } from "@/features/organizations/api/organizationSchemas"
import { ORGANIZATION, ORGANIZATIONS } from "@/features/organizations/fixtures/organizations"

const showsOrganizerShell = async ({ canvas }: Pick<StoryContext, "canvas">) => {
  await expect(canvas.getByRole("navigation", { name: "Navigace organizace a akce" })).toBeVisible()
  const brand = canvas.getByRole("link", { name: "akc.io" })
  const switcher = canvas.getByRole("button", { name: /^Přepnout organizaci:/ })
  const centerY = (element: HTMLElement) => {
    const { top, height } = element.getBoundingClientRect()
    return top + height / 2
  }
  await expect(Math.abs(centerY(brand) - centerY(switcher))).toBeLessThan(1)
  await expect(canvas.getByRole("link", { name: "Přehled organizací" })).toBeVisible()
  await expect(canvas.getByRole("button", { name: "Uživatelské menu" })).toBeVisible()
  await expect(canvas.getByRole("button", { name: "Toggle theme" })).toBeVisible()
  await expect(canvas.queryByText("Akce a turnusy")).not.toBeInTheDocument()
}

const meta = {
  title: "Screens/Organization/Organizations",
  ...screenMeta,
  args: { url: "/organizations" },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

/** Choosing which organization's event list to open (S2-03). */
export const Organizations: Story = {
  play: async (context) => {
    await showsHeading("Vyberte organizaci")(context)
    await showsOrganizerShell(context)
    const organizations = context.canvas.getByRole("list", { name: "Vaše organizace" })
    const organization = within(organizations).getByRole("link", {
      name: `${ORGANIZATION.name} Otevřít seznam akcí`,
    })
    await expect(organization).toHaveAttribute("href", `/organizations/${ORGANIZATION.id}`)
    const account = context.canvas.getByRole("button", { name: "Uživatelské menu" })
    await expect(account).toHaveTextContent("PK")
    await userEvent.click(account)
    const body = within(context.canvasElement.ownerDocument.body)
    const menu = within(await body.findByRole("menu"))
    await waitFor(() => expect(menu.getByText(ORGANIZER.email)).toBeVisible())
    await expect(menu.getByRole("menuitem", { name: "Odhlásit se" })).toBeVisible()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(body.queryByRole("menu")).not.toBeInTheDocument())
  },
}

/** A new organizer: the way to the first organization. */
export const NoOrganizations: Story = {
  beforeEach: ({ msw }) => {
    msw.use(http.get(apiUrl("/organizations"), () => HttpResponse.json([])))
  },
  play: async (context) => {
    await showsText("Zatím nemáte organizaci")
    await showsOrganizerShell(context)
    await expect(
      context.canvas
        .getByRole("heading", { name: "Zatím nemáte organizaci" })
        .closest('[data-slot="empty"]'),
    ).toBeVisible()
  },
}

/** The list could not be loaded: the app-wide error page inside the workspace's one <main>. */
export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", "/organizations"))
  },
  play: async ({ canvasElement }) => {
    await showsText("Stránku se nepodařilo načíst")
    await expect(canvasElement.querySelectorAll("main")).toHaveLength(1)
  },
}

const MANY = organizationsSchema.parse([
  ...ORGANIZATIONS,
  {
    id: "0190c0de-0000-7000-8000-000000000203",
    name: "Turistický oddíl mládeže Jizerka při Základní škole Liberec, Husova 142, z. s.",
  },
  { id: "0190c0de-0000-7000-8000-000000000204", name: "Spolek Lípa" },
  { id: "0190c0de-0000-7000-8000-000000000205", name: "Junák – český skaut, středisko Vlčata" },
])

/** Several organizations with a long name on a wide desktop: more columns, names wrap (S5-T07). */
export const ManyOrganizationsAt1920: Story = {
  globals: AT_1920,
  beforeEach: ({ msw }) => {
    msw.use(http.get(apiUrl("/organizations"), () => HttpResponse.json(MANY)))
  },
  play: async (context) => {
    await showsHeading("Vyberte organizaci")(context)
    const cards = within(context.canvas.getByRole("list", { name: "Vaše organizace" })).getAllByRole(
      "listitem",
    )
    await expect(cards).toHaveLength(MANY.length)
    // Four in the first row.
    const tops = cards.slice(0, 4).map((card) => card.getBoundingClientRect().top)
    for (const top of tops) await expect(top).toBe(tops[0])
    await fitsTheWindow()
  },
}

/** Several organizations at 1440 px in the dark theme. */
export const ManyOrganizationsAt1440Dark: Story = {
  ...ManyOrganizationsAt1920,
  globals: { ...AT_1440, theme: "dark" },
  play: async (context) => {
    await showsHeading("Vyberte organizaci")(context)
    await fitsTheWindow()
  },
}
