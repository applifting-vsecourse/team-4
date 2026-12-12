import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent } from "storybook/test"

import { screenMeta, showsHeading } from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { authHandlers } from "@/features/auth/fixtures/handlers"

const meta = {
  title: "Screens/Public/Password reset",
  ...screenMeta,
  args: { url: "/forgot-password" },
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers.signedOut())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

export const RequestForm: Story = { play: showsHeading("Obnovení hesla") }

export const RequestValidation: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Odeslat odkaz" }))
    await showsText("Zadejte e-mail.")
  },
}

export const RequestSent: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers.resetRequested())
  },
  play: async ({ canvas }) => {
    await userEvent.type(await canvas.findByLabelText("E-mail"), "jana@modrahora.example")
    await userEvent.click(canvas.getByRole("button", { name: "Odeslat odkaz" }))
    await showsText("Žádost je odeslána")
  },
}

export const NewPasswordForm: Story = {
  args: { url: "/reset-password?token=abc" },
  play: showsHeading("Nové heslo"),
}

export const NewPasswordTooShort: Story = {
  args: { url: "/reset-password?token=abc" },
  play: async ({ canvas }) => {
    await userEvent.type(await canvas.findByLabelText("Nové heslo"), "krátké")
    await userEvent.click(canvas.getByRole("button", { name: "Nastavit nové heslo" }))
    await showsText("Heslo musí mít alespoň 8 znaků.")
  },
}

export const NewPasswordSaved: Story = {
  args: { url: "/reset-password?token=abc" },
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers.resetDone())
  },
  play: async ({ canvas }) => {
    await userEvent.type(await canvas.findByLabelText("Nové heslo"), "nove-tajne-heslo")
    await userEvent.click(canvas.getByRole("button", { name: "Nastavit nové heslo" }))
    await showsText("Heslo je změněné")
    await expect(canvas.getByRole("link", { name: "Přihlásit se" })).toBeVisible()
  },
}

export const ExpiredLink: Story = {
  args: { url: "/reset-password?token=expired" },
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers.resetRefused())
  },
  play: async ({ canvas }) => {
    await userEvent.type(await canvas.findByLabelText("Nové heslo"), "nove-tajne-heslo")
    await userEvent.click(canvas.getByRole("button", { name: "Nastavit nové heslo" }))
    await showsText("Odkaz je neplatný nebo vypršel")
    await expect(canvas.getByRole("link", { name: "Vyžádat nový odkaz" })).toBeVisible()
  },
}

export const MissingToken: Story = {
  args: { url: "/reset-password" },
  play: async ({ canvas }) => {
    await showsText("Odkaz je neplatný nebo vypršel")
    await expect(await canvas.findByRole("link", { name: "Vyžádat nový odkaz" })).toBeVisible()
  },
}

/** BetterAuth redirects a used or expired link here with `error`. */
export const UsedLink: Story = {
  args: { url: "/reset-password?error=INVALID_TOKEN" },
  play: async ({ canvas }) => {
    await showsText("Odkaz je neplatný nebo vypršel")
    await expect(await canvas.findByRole("link", { name: "Vyžádat nový odkaz" })).toBeVisible()
  },
}

export const SamePasswordRefused: Story = {
  args: { url: "/reset-password?token=abc" },
  beforeEach: ({ msw }) => {
    msw.use(...authHandlers.resetRefused("PASSWORD_SAME_AS_CURRENT"))
  },
  play: async ({ canvas }) => {
    await userEvent.type(await canvas.findByLabelText("Nové heslo"), "dosavadni-heslo")
    await userEvent.click(canvas.getByRole("button", { name: "Nastavit nové heslo" }))
    await showsText("Nové heslo musí být jiné než dosavadní.")
    await expect(canvas.getByLabelText("Nové heslo")).toBeVisible()
  },
}
