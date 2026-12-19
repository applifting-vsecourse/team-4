import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { screenMeta, showsHeading } from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { authHandlers } from "@/features/auth/fixtures/handlers"
import { participantHandlers } from "@/features/participant-access/fixtures/handlers"
import { PARTICIPANT } from "@/features/participant-access/fixtures/participant"

const meta = {
  title: "Screens/Public/Login",
  ...screenMeta,
  args: { url: "/login" },
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers.signedOut())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

async function signIn({ canvas }: Pick<StoryContext, "canvas">) {
  await userEvent.type(await canvas.findByLabelText("E-mail"), "jana@modrahora.example")
  await userEvent.type(canvas.getByLabelText("Heslo"), "tajne-heslo")
  await userEvent.click(canvas.getByRole("button", { name: "Přihlásit se" }))
}

/** Organizer sign-in (S2-01). */
export const Login: Story = { play: showsHeading("Přihlášení organizátora") }

/** Organizer sign-in preserves an existing participant account and all mobile destinations. */
export const MobileParticipantAccount: Story = {
  globals: { viewport: { value: "mobile", isRotated: false }, theme: "dark" },
  beforeEach: ({ msw }) => {
    msw.use(...participantHandlers.signedIn())
  },
  play: async (context) => {
    await showsHeading("Přihlášení organizátora")(context)
    const header = within(context.canvasElement.querySelector("header")!)
    await userEvent.click(await header.findByRole("button", { name: "Účet" }))
    const body = within(context.canvasElement.ownerDocument.body)
    const account = within(await body.findByRole("menu"))
    await waitFor(() => expect(account.getByText(PARTICIPANT.email)).toBeVisible())
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(body.queryByRole("menu")).not.toBeInTheDocument())
    await userEvent.click(header.getByRole("button", { name: "Otevřít menu" }))
    const menu = within(await body.findByRole("dialog", { name: "Menu" }))
    await expect(menu.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Katalog akcí",
      "Pro účastníky",
      "Pro organizátory",
      "Ceník",
      "Moje přihlášky",
      "Správa akcí",
    ])
    await expect(menu.getByRole("link", { name: "Správa akcí", current: "page" })).toHaveAttribute(
      "data-variant",
      "navigation",
    )
    await expect(
      context.canvasElement.ownerDocument.documentElement.scrollWidth,
    ).toBeLessThanOrEqual(360)
  },
}

export const ValidationErrors: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Přihlásit se" }))
    await showsText("Zadejte e-mail.")
    await showsText("Zadejte heslo.")
  },
}

export const SigningIn: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers.pending())
  },
  play: async (context) => {
    await signIn(context)
    await expect(context.canvas.getByRole("button", { name: "Přihlásit se" })).toBeDisabled()
  },
}

export const InvalidCredentials: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers.signInRefused())
  },
  play: async (context) => {
    await signIn(context)
    await showsText("Nesprávný e-mail nebo heslo.")
  },
}

export const SignInFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers.signInRefused("INTERNAL_SERVER_ERROR"))
  },
  play: async (context) => {
    await signIn(context)
    await showsText("Přihlášení se nezdařilo. Zkuste to prosím znovu.")
  },
}
