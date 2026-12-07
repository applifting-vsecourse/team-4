import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { apiUrl, failOn, neverAnswer } from "@/screens/msw"
import { eventUrl, organizerBackend, screenMeta, showsHeading } from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import {
  ADD_TERM_PREVIEW,
  makeOwnChange,
  REPLACE_TERM_PREVIEW,
} from "@/features/registrations/fixtures/registrationChanges"
import {
  makeChangeForm,
  makeRegistrationDetail,
  TERM_AUGUST,
  TERM_JULY,
} from "@/features/registrations/fixtures/registrations"

const REGISTRATION_ID = makeRegistrationDetail().id
const DETAIL = "/organizations/:organizationId/events/:eventId/registrations/:registrationId"
const CHANGES = `${DETAIL}/changes`
const REVIEW = "Kontrola změn přihlášky"
const NAME = "Anna Nováková"

const meta = {
  title: "Screens/Event/RegistrationEdit",
  ...screenMeta,
  args: { url: eventUrl(`/registrations/${REGISTRATION_ID}/edit`) },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend(), ...registrationHandlers.managedChange())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

/** The review dialog with the server's preview, once it faded in. */
const review = async (name: string | RegExp = REVIEW) => {
  const current = () => screen.getByRole("dialog", { name })
  await waitFor(
    async () => {
      await expect(within(current()).queryByText("Načítám kontrolu změn…")).not.toBeInTheDocument()
      await expect(within(current()).getByText(/Původní a navržené údaje/)).toBeInTheDocument()
      await expect(current()).toBeVisible()
    },
    { timeout: 5000 },
  )
  return within(current())
}

/** Ticks a term of the event, then opens the review. */
async function addTerm({ canvas }: Pick<StoryContext, "canvas">, label: string) {
  await userEvent.click(await canvas.findByRole("checkbox", { name: new RegExp(label) }))
  await userEvent.click(canvas.getByRole("button", { name: "Zkontrolovat změny" }))
}

/** Every field prefilled; the e-mail read-only (F10-1). */
export const RegistrationEdit: Story = {
  play: async (context) => {
    await showsHeading("Upravit přihlášku")(context)
    const { canvas } = context
    await expect(await canvas.findByRole("textbox", { name: "Jméno" })).toHaveValue("Anna")
    // The shared phone control: the country apart, the number as the participant reads it.
    await expect(canvas.getByRole("textbox", { name: "Telefon" })).toHaveValue("601 234 567")
    await expect(canvas.getByRole("combobox", { name: "Země a předvolba" })).toHaveTextContent(
      "+420",
    )
    await expect(canvas.getByRole("textbox", { name: "Jméno" })).toBeRequired()
    await expect(canvas.getByText("E-mail přihlášení")).toBeVisible()
    await expect(canvas.getByText(makeRegistrationDetail().email)).toBeVisible()
    await expect(canvas.queryByRole("textbox", { name: /E-mail/ })).not.toBeInTheDocument()
    await expect(canvas.getByRole("checkbox", { name: /Turnus 1/ })).toBeChecked()
    await expect(canvas.getByRole("checkbox", { name: /Turnus 3/ })).not.toBeChecked()
    await expect(canvas.getByText("Pohlaví pro ubytování")).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Zpět bez uložení" })).toBeVisible()
  },
}

export const Loading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", `${DETAIL}/change-form`))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("status", { name: "Načítání přihlášky" })).toBeVisible()
  },
}

export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", `${DETAIL}/change-form`))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "Zkusit znovu" })).toBeVisible()
  },
}

export const NothingChanged: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Zkontrolovat změny" }))
    await showsText(/Nic se nezměnilo/)
  },
}

/** Errors stand beside their fields, are announced with them, and the first one is focused. */
export const ValidationError: Story = {
  play: async ({ canvas }) => {
    const lastName = await canvas.findByRole("textbox", { name: "Příjmení" })
    await userEvent.clear(lastName)
    await userEvent.paste("N".repeat(101))
    const phone = canvas.getByRole("textbox", { name: "Telefon" })
    await userEvent.clear(phone)
    await userEvent.type(phone, "+999 123 4567")
    await userEvent.click(canvas.getByRole("button", { name: "Zkontrolovat změny" }))
    await showsText("Příjmení může mít nejvýše 100 znaků.")
    await expect(lastName).toHaveAccessibleDescription("Příjmení může mít nejvýše 100 znaků.")
    await expect(phone).toHaveAccessibleDescription(/Zadejte platné telefonní číslo/)
    await waitFor(() => expect(lastName).toHaveFocus())
  },
}

/** A valid number in any common notation is accepted (F10-1). */
export const PhoneFormatting: Story = {
  play: async ({ canvas }) => {
    const phone = await canvas.findByRole("textbox", { name: "Telefon" })
    await userEvent.clear(phone)
    await userEvent.type(phone, "+420 (777) 123-456")
    await userEvent.click(canvas.getByRole("button", { name: "Zkontrolovat změny" }))
    await review()
  },
}

/** An added term waits for the evaluation from now; the participant is mailed. */
export const ReviewAddTerm: Story = {
  args: { url: eventUrl(`/registrations/${REGISTRATION_ID}/edit?tab=details`) },
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.managedChange(ADD_TERM_PREVIEW))
  },
  play: async (context) => {
    await addTerm(context, "Turnus 3")
    await showsText(/v pořadí se řadí od okamžiku přidání/)
    const dialog = await review()
    await expect(dialog.getByText(/ne od data přihlášky/)).toBeVisible()
    await expect(dialog.getByText(/účastník e-mail se shrnutím změny/)).toBeVisible()
    await expect(dialog.queryByText(/schválit organizátor/)).not.toBeInTheDocument()
    await userEvent.click(dialog.getByRole("button", { name: "Potvrdit změnu" }))
    await showsHeading(NAME)(context)
  },
}

/** Replacing a term: one cancelled, another added, in one review. */
export const ReviewReplaceTerm: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.managedChange(REPLACE_TERM_PREVIEW),
      http.get(apiUrl(DETAIL), () =>
        HttpResponse.json(makeRegistrationDetail({ terms: [TERM_JULY, TERM_AUGUST] })),
      ),
    )
  },
  play: async (context) => {
    await userEvent.click(await context.canvas.findByRole("checkbox", { name: /Turnus 1/ }))
    await showsText(/Uvolní se jen místo, které účastník skutečně drží/)
    await addTerm(context, "Turnus 3")
    const dialog = await review()
    await expect(dialog.getByText(/Úprava nemění platby ani storno poplatky/)).toBeVisible()
  },
}

/** The registration changed while the form was open: nothing is saved. */
export const SaveStale: Story = {
  beforeEach: ({ msw }) => {
    // The first matching handler answers: the refusal before the stored change.
    msw.use(
      ...failOn("post", CHANGES, 409, {
        code: "registration_stale",
        message: "Přihláška se mezitím změnila. Načtěte ji znovu a změnu potvrďte.",
      }),
      ...registrationHandlers.managedChange(ADD_TERM_PREVIEW),
    )
  },
  play: async (context) => {
    await addTerm(context, "Turnus 3")
    const dialog = await review()
    await userEvent.click(dialog.getByRole("button", { name: "Potvrdit změnu" }))
    await expect(
      await dialog.findByRole("button", { name: "Načíst přihlášku znovu" }),
    ).toBeVisible()
    // The edit stays where it was, behind the open review.
    await expect(
      context.canvas.getByRole("checkbox", { name: /Turnus 3/, hidden: true }),
    ).toBeChecked()
  },
}

/**
 * A request of the participant waits: it is decided first, in the detail.
 * The form stays with what was entered.
 */
export const PendingRequest: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...registrationHandlers.registrationChanges([
        makeOwnChange({ registrationId: REGISTRATION_ID }),
      ]),
    )
  },
  play: async ({ canvas }) => {
    await showsText("Přihláška má nevyřízenou žádost účastníka o změnu")
    await expect(canvas.getByRole("link", { name: "Rozhodnout o žádosti" })).toHaveAttribute(
      "href",
      expect.stringContaining(`/registrations/${REGISTRATION_ID}`),
    )
    const firstName = canvas.getByRole("textbox", { name: "Jméno" })
    await userEvent.clear(firstName)
    await userEvent.type(firstName, "Hana")
    await userEvent.click(canvas.getByRole("button", { name: "Zkontrolovat změny" }))
    await showsText(/důvod je uvedený nahoře/)
    await expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    await expect(firstName).toHaveValue("Hana")
  },
}

/** The participant files a request between the review and the save: the way out, not a retry. */
export const PendingRequestOnSave: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      ...failOn("post", CHANGES, 409, {
        code: "change_pending",
        message: "Přihláška má nevyřízenou žádost účastníka o změnu. Nejdřív o ní rozhodněte.",
      }),
      ...registrationHandlers.managedChange(ADD_TERM_PREVIEW),
    )
  },
  play: async (context) => {
    await addTerm(context, "Turnus 3")
    const dialog = await review()
    await userEvent.click(dialog.getByRole("button", { name: "Potvrdit změnu" }))
    await expect(await dialog.findByRole("link", { name: "Rozhodnout o žádosti" })).toBeVisible()
    await expect(dialog.queryByRole("button", { name: "Zkusit znovu" })).not.toBeInTheDocument()
  },
}

/** Saved by someone else since the form opened: the review shows it as a conflict. */
export const ChangedMeanwhile: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...registrationHandlers.managedChange({ ...ADD_TERM_PREVIEW, version: 1 }))
  },
  play: async (context) => {
    await addTerm(context, "Turnus 3")
    const dialog = await review()
    await showsText(/Přihláška se mezitím změnila/)
    await expect(dialog.getByRole("button", { name: "Načíst přihlášku znovu" })).toBeVisible()
    await expect(dialog.queryByRole("button", { name: "Potvrdit změnu" })).not.toBeInTheDocument()
  },
}

/** Every term cancelled: the data can be corrected, a term added again, nothing cancelled twice. */
export const CancelledRegistration: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(DETAIL), () =>
        HttpResponse.json(
          makeRegistrationDetail({
            terms: [{ ...TERM_JULY, status: "cancelled" }],
            amountDueMinor: 0,
            balanceMinor: 0,
            paymentState: "none",
          }),
        ),
      ),
    )
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("checkbox", { name: /Turnus 1/ })).not.toBeChecked()
    await expect(canvas.queryByText("Odhlášení ze všech termínů")).not.toBeInTheDocument()
    const phone = canvas.getByRole("textbox", { name: "Telefon" })
    await userEvent.clear(phone)
    await userEvent.type(phone, "731 987 654")
    await userEvent.click(canvas.getByRole("button", { name: "Zkontrolovat změny" }))
    await review()
  },
}

/**
 * A required answer still missing: the data is corrected without it, a term
 * added or replaced only with it.
 */
export const MissingRequiredAnswer: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(DETAIL), () =>
        HttpResponse.json(
          makeRegistrationDetail({ gender: null, terms: [TERM_JULY, TERM_AUGUST] }),
        ),
      ),
      http.get(apiUrl(`${DETAIL}/change-form`), () =>
        HttpResponse.json(makeChangeForm({ isGenderRequired: true })),
      ),
    )
  },
  play: async (context) => {
    await showsText("Přihláška potřebuje doplnit odpověď")
    await showsText(/Údaje lze opravit a termíny odhlásit i bez ní/)
    await addTerm(context, "Turnus 3")
    await showsText(/i kdyby to mělo být „Nechci uvést“/)
    // The first invalid field: the gender answer, on its first option.
    await waitFor(() => expect(context.canvas.getByRole("radio", { name: "Žena" })).toHaveFocus())
  },
}

/** A required answer still missing does not hold back a correction of the data. */
export const MissingAnswerDataCorrection: Story = {
  beforeEach: MissingRequiredAnswer.beforeEach,
  play: async ({ canvas }) => {
    const firstName = await canvas.findByRole("textbox", { name: "Jméno" })
    await userEvent.type(firstName, "-Marie")
    await userEvent.click(canvas.getByRole("button", { name: "Zkontrolovat změny" }))
    await review()
  },
}

/** Leaving the editor returns to the tab from which the organizer opened it. */
export const CancelReturnsToDetails: Story = {
  args: { url: eventUrl(`/registrations/${REGISTRATION_ID}/edit?tab=details`) },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Zpět bez uložení" }))
    await expect(await canvas.findByRole("tab", { name: "Údaje přihlášky" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    await expect(await canvas.findByRole("region", { name: "Kontakt" })).toBeVisible()
  },
}
