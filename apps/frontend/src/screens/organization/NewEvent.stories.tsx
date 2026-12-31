import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { failOn, neverAnswer } from "@/screens/msw"
import { organizerBackend, screenMeta, showsHeading } from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { ORGANIZATION } from "@/features/organizations/fixtures/organizations"

const CREATE = "/organizations/:organizationId/events"

const meta = {
  title: "Screens/Organization/NewEvent",
  ...screenMeta,
  args: { url: `/organizations/${ORGANIZATION.id}/events/new` },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

async function create({ canvas }: Pick<StoryContext, "canvas">) {
  await userEvent.type(await canvas.findByLabelText("Název akce"), "Podzimní víkend 2027")
  await userEvent.type(canvas.getByLabelText("Místo"), "Chata Javor, Hlinsko")
  await userEvent.type(canvas.getByLabelText("Popis"), "Víkend v lese pro starší oddíly.")
  await userEvent.click(canvas.getByRole("button", { name: "Vytvořit akci" }))
}

/** Creating an event (S2-04). */
export const NewEvent: Story = { play: showsHeading("Nová akce") }

export const ValidationErrors: Story = {
  play: async ({ canvas }) => {
    await userEvent.type(await canvas.findByLabelText("Název akce"), "  ")
    await userEvent.click(await canvas.findByRole("button", { name: "Vytvořit akci" }))
    await showsText("Vyplňte název akce.")
    await showsText("Vyplňte místo.")
    await showsText("Vyplňte popis.")
  },
}

export const Creating: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("post", CREATE))
  },
  play: async (context) => {
    await create(context)
    await expect(context.canvas.getByRole("button", { name: "Vytvořit akci" })).toBeDisabled()
  },
}

/** The server refuses a value and says why. */
export const Refused: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", CREATE, 400, { message: "Název akce už v organizaci existuje." }))
  },
  play: async (context) => {
    await create(context)
    await showsText("Název akce už v organizaci existuje.")
  },
}

/** Free has created its three events; the form keeps what was typed and says why. */
export const FreeEventLimit: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", CREATE, 403, {
        code: "free_event_limit",
        message:
          "Ve Free lze vytvořit nejvýše 3 akce za celou dobu existence organizace " +
          "a všechny už jsou využité. Smazání akce místo nevrací. Další akci vytvoříte s Premium.",
      }),
    )
  },
  play: async (context) => {
    await create(context)
    await showsText(/Ve Free lze vytvořit nejvýše 3 akce/)
    await expect(context.canvas.getByLabelText("Název akce")).toHaveValue("Podzimní víkend 2027")
    const offer = context.canvas.getByRole("button", { name: "Přejít na Premium" })
    await userEvent.click(offer)
    const dialog = await screen.findByRole("dialog", { name: "Limit akcí ve Free je vyčerpaný" })
    const choose = within(dialog).getByRole("link", { name: /Vybrat tarif/ })
    await expect(choose).toHaveAttribute("href", `/organizations/${ORGANIZATION.id}/settings`)
    // A new tab, so the form keeps what was typed.
    await expect(choose).toHaveAttribute("target", "_blank")
    await userEvent.click(within(dialog).getByRole("button", { name: "Teď ne" }))
    await waitFor(() => expect(offer).toHaveFocus())
    await expect(context.canvas.getByLabelText("Název akce")).toHaveValue("Podzimní víkend 2027")
  },
}

export const CreateFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("post", CREATE))
  },
  play: async (context) => {
    await create(context)
    await showsText("Akci se nepodařilo vytvořit. Zkuste to prosím znovu.")
  },
}
