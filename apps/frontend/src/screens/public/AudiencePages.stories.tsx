import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { screenMeta, showsHeading } from "@/screens/screenMeta"

import { authHandlers } from "@/features/auth/fixtures/handlers"
import { participantHandlers } from "@/features/participant-access/fixtures/handlers"
import { publicEventHandlers } from "@/features/public-events/fixtures/handlers"
import { registrationHandlers } from "@/features/registrations/fixtures/handlers"

const meta = {
  title: "Screens/Public/Audience pages",
  ...screenMeta,
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

// Both pages are static: no request handlers, so they render without the API (F58/F59).
const linksTo =
  (links: Record<string, string>) =>
  async ({ canvasElement }: Pick<StoryContext, "canvasElement">) => {
    const main = within(within(canvasElement).getByRole("main"))
    for (const [name, href] of Object.entries(links)) {
      await expect(main.getByRole("link", { name })).toHaveAttribute("href", href)
    }
  }

const showsActiveAudience = async (canvasElement: HTMLElement, name: string) => {
  const header = within(within(canvasElement).getByRole("banner"))
  const activeLink = header.getByRole("link", { name, current: "page" })
  const navigationLinks = header
    .getAllByRole("navigation")
    .flatMap((navigation) => within(navigation).getAllByRole("link"))
  for (const link of navigationLinks) {
    await expect(link).toHaveAttribute("data-variant", "navigation")
    await expect(getComputedStyle(link).borderRadius).toBe("999px")
    await expect(link).toHaveClass("hover:bg-secondary")
    if (link !== activeLink) await expect(link).not.toHaveAttribute("aria-current")
  }

  await expect(activeLink).toHaveClass("aria-[current=page]:bg-secondary")
}

/** For organizers: benefits, a sample with made-up data, sign-up and sign-in. */
export const ForOrganizers: Story = {
  args: { url: "/for-organizers" },
  play: async (context) => {
    await showsHeading("Pro organizátory")(context)
    await showsActiveAudience(context.canvasElement, "Pro organizátory")
    await expect(context.canvas.getByText("Návrh: přijmout")).toBeVisible()
    await expect(context.canvas.getByText("Simulace")).toBeVisible()
    await linksTo({
      "Založit účet": "/signup",
      "Přihlásit se": "/login",
      Ceník: "/#cenik",
      Úvod: "/",
      "Pro účastníky": "/for-participants",
    })(context)
  },
}

/** For participants: benefits, a sample with made-up data, catalog and my registrations. */
export const ForParticipants: Story = {
  args: { url: "/for-participants" },
  play: async (context) => {
    await showsHeading("Pro účastníky")(context)
    await showsActiveAudience(context.canvasElement, "Pro účastníky")
    // A sample marked as such, without technical wording (S5-T08).
    await expect(context.canvas.getByText("Smyšlená data")).toBeVisible()
    await expect(context.canvas.queryByText(/Simulovan|Europe\/Prague/)).not.toBeInTheDocument()
    await linksTo({
      "Hledat v katalogu": "/events",
      "Moje přihlášky": "/my-registrations",
      Úvod: "/",
      "Pro organizátory": "/for-organizers",
    })(context)
  },
}

/** The selected header pill uses the same semantic colours in the dark theme. */
export const DarkActivePage: Story = {
  ...ForParticipants,
  globals: { theme: "dark" },
}

/** Changing the selected page keeps every header control in the same position. */
export const StableHeaderNavigation: Story = {
  args: { url: "/for-participants" },
  beforeEach: ({ msw }) => {
    msw.use(...publicEventHandlers.catalogList(), ...authHandlers.signedOut())
  },
  play: async (context) => {
    await showsHeading("Pro účastníky")(context)
    const document = context.canvasElement.ownerDocument
    await document.fonts.ready
    const header = () => context.canvasElement.querySelector("header")!
    await waitFor(() =>
      expect(
        within(header()).queryByRole("status", { name: "Načítání účtu" }),
      ).not.toBeInTheDocument(),
    )
    const positions = () =>
      Array.from(header().querySelectorAll("a, button"), (control) => {
        const { x, y, width, height } = control.getBoundingClientRect()
        return [x, y, width, height]
      })
    const initialPositions = positions()
    const hasAccount = Boolean(within(header()).queryByRole("button", { name: "Účet" }))
    const staysStable = async () => {
      await waitFor(async () => {
        await expect(positions()).toEqual(initialPositions)
        await expect(Boolean(within(header()).queryByRole("button", { name: "Účet" }))).toBe(
          hasAccount,
        )
      })
      await expect(
        within(header())
          .getAllByRole("link")
          .map((link) => link.textContent),
      ).toEqual([
        "akc.io",
        "Katalog akcí",
        "Pro účastníky",
        "Pro organizátory",
        "Ceník",
        "Moje přihlášky",
        "Správa akcí",
      ])
      const controls = Array.from(header().querySelectorAll("a, button"))
        .map((control) => control.getBoundingClientRect())
        .filter((box) => box.width > 0)
      for (const [index, box] of controls.entries()) {
        const previous = controls[index - 1]
        if (previous) await expect(previous.right).toBeLessThanOrEqual(box.left)
      }
      await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
        document.documentElement.clientWidth,
      )
    }

    for (const [name, heading] of [
      ["Pro organizátory", "Pro organizátory"],
      ["Katalog akcí", "Katalog akcí"],
      ["akc.io", "Akce bez chaosu"],
      ["Moje přihlášky", "Moje přihlášky"],
      ["Správa akcí", "Přihlášení organizátora"],
      ["Pro účastníky", "Pro účastníky"],
    ] as const) {
      await userEvent.click(within(header()).getByRole("link", { name }))
      await showsHeading(heading)(context)
      await staysStable()
    }
    await userEvent.click(within(header()).getByRole("link", { name: "Správa akcí" }))
    await showsHeading("Přihlášení organizátora")(context)
    await userEvent.click(context.canvas.getByRole("link", { name: "Registrovat organizátora" }))
    await showsHeading("Registrace organizátora")(context)
    await staysStable()
  },
}

export const DarkStableHeaderNavigation: Story = {
  ...StableHeaderNavigation,
  globals: { theme: "dark" },
}

/** The participant account survives the same public and organizer access journey. */
export const SignedInStableHeaderNavigation: Story = {
  ...StableHeaderNavigation,
  beforeEach: ({ msw }) => {
    msw.use(
      ...publicEventHandlers.catalogList(),
      ...authHandlers.signedOut(),
      ...participantHandlers.signedIn(),
      ...registrationHandlers.own(),
    )
  },
}

/** The complete desktop header also fits at its 1024 px breakpoint. */
export const NarrowDesktopNavigation: Story = {
  ...SignedInStableHeaderNavigation,
  globals: { viewport: { value: "organizer1024", isRotated: false } },
}

/** Mobile keeps the active page distinct and updates it after navigating. */
export const MobileActivePage: Story = {
  args: { url: "/for-participants" },
  globals: { viewport: { value: "mobile", isRotated: false } },
  play: async (context) => {
    await showsHeading("Pro účastníky")(context)
    await userEvent.click(context.canvas.getByRole("button", { name: "Otevřít menu" }))
    const body = within(context.canvasElement.ownerDocument.body)
    const menu = within(await body.findByRole("dialog", { name: "Menu" }))
    await expect(
      menu.getByRole("link", { name: "Pro účastníky", current: "page" }),
    ).toHaveAttribute("data-variant", "navigation")
    const organizers = menu.getByRole("link", { name: "Pro organizátory" })
    await expect(organizers).not.toHaveAttribute("aria-current")
    await expect(organizers).toHaveAttribute("data-variant", "navigation")
    await userEvent.click(organizers)
    await showsHeading("Pro organizátory")(context)
    await expect(body.queryByRole("dialog")).not.toBeInTheDocument()
    await userEvent.click(context.canvas.getByRole("button", { name: "Otevřít menu" }))
    const updatedMenu = within(await body.findByRole("dialog", { name: "Menu" }))
    await expect(
      updatedMenu.getByRole("link", { name: "Pro organizátory", current: "page" }),
    ).toHaveAttribute("data-variant", "navigation")
    await expect(updatedMenu.getByRole("link", { name: "Pro účastníky" })).not.toHaveAttribute(
      "aria-current",
    )
  },
}
