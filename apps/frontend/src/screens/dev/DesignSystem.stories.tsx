import type { Meta, StoryObj } from "@storybook/react-vite"
import { toast } from "sonner"
import { expect, screen, userEvent, waitFor } from "storybook/test"

import { screenMeta, showsHeading } from "@/screens/screenMeta"

import { authHandlers } from "@/features/auth/fixtures/handlers"

const meta = {
  title: "Screens/Dev/Design system",
  ...screenMeta,
  args: { url: "/design-system" },
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers.signedOut())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

/** The kit, the shared components and tokens in one page; development builds only (#79). */
export const DesignSystem: Story = {
  play: async (context) => {
    await showsHeading("akc.io design system")(context)
    const table = await context.canvas.findByRole("table", {
      name: "Přihlášky na Letní tábor 2027",
    })
    await expect(table.parentElement).toHaveAttribute("data-slot", "table-container")
    await expect(table.parentElement).toHaveClass(
      "rounded-md",
      "border",
      "border-border",
      "bg-card",
    )
    await expect(table.querySelector("thead")).toHaveAttribute("data-variant", "muted")
  },
}

export const InformationHelp: Story = {
  play: async (context) => {
    await showsHeading("akc.io design system")(context)
    const help = await context.canvas.findByRole("button", {
      name: "Jak funguje zveřejnění rozdělení",
    })
    await userEvent.hover(help)
    await expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Účastníci uvidí své pokoje podle uloženého rozdělení tohoto termínu.",
    )
    await userEvent.unhover(help)
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument())
    await userEvent.click(help)
    await waitFor(() => expect(screen.getByRole("tooltip")).toBeVisible())
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument())
    help.focus()
    await waitFor(() => expect(screen.getByRole("tooltip")).toBeVisible())
    await userEvent.keyboard("{Escape}")
  },
}

/** The colour a computed shadow or border gets from `var(--ring)` on this page. */
function ringColors() {
  const probe = document.createElement("div")
  probe.style.boxShadow = "0 0 0 3px var(--ring)"
  probe.style.border = "1px solid var(--ring)"
  document.body.append(probe)
  const { boxShadow, borderTopColor } = getComputedStyle(probe)
  probe.remove()
  return { shadow: /^(.*?\))\s/.exec(boxShadow)?.[1] ?? boxShadow, border: borderTopColor }
}

/**
 * A focused button shows the ring at full strength, and an outline button's
 * boundary turns to it (WCAG 2.4.7, 1.4.11): the G pill rules must not hide either.
 */
const showsFocusedButtons: Story["play"] = async (context) => {
  await showsHeading("akc.io design system")(context)
  const ring = ringColors()
  for (const name of ["default", "outline", "secondary", "ghost"]) {
    const button = context.canvas.getByRole("button", { name: new RegExp(`^${name}$`) })
    button.focus()
    await expect(button.matches(":focus-visible")).toBe(true)
    await waitFor(() => expect(getComputedStyle(button).boxShadow).toContain(ring.shadow))
    if (name === "outline") {
      await expect(getComputedStyle(button).borderTopColor).toBe(ring.border)
    }
  }
}

/** The check measures the buttons only; the page itself is the story above. */
const BUTTONS_ONLY = { a11y: { test: "error", context: { include: ["#buttons"] } } }

export const FocusedButtons: Story = { parameters: BUTTONS_ONLY, play: showsFocusedButtons }

export const FocusedButtonsDark: Story = {
  globals: { theme: "dark" },
  parameters: BUTTONS_ONLY,
  play: showsFocusedButtons,
}

const TOASTS = [
  ["Toast", "Platba zaznamenána"],
  ["Chybový toast", "Platbu se nepodařilo uložit"],
  ["Varovný toast", "Termín je skoro plný"],
  ["Informační toast", "Návrh se přepočítává"],
] as const

/**
 * A toast of every tone stays open, so the accessibility check measures their
 * contrast (WCAG AA) after the play function.
 */
const showsEveryToast: Story["play"] = async (context) => {
  await showsHeading("akc.io design system")(context)
  toast.dismiss()
  for (const [button, message] of TOASTS) {
    await userEvent.click(context.canvas.getByRole("button", { name: button }))
    await waitFor(() => expect(screen.getByText(message)).toBeVisible())
  }
}

/** The check measures the toasts only; the page itself is the story above. */
const TOASTS_ONLY = { a11y: { test: "error", context: { include: ["[data-sonner-toaster]"] } } }

export const Toasts: Story = {
  parameters: TOASTS_ONLY,
  play: showsEveryToast,
}

export const ToastsDark: Story = {
  globals: { theme: "dark" },
  parameters: TOASTS_ONLY,
  play: showsEveryToast,
}
