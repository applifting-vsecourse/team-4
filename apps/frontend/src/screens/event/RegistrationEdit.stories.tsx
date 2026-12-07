import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { apiUrl, failOn, neverAnswer } from "@/screens/msw"
import {
  AT_1024,
  AT_1440,
  AT_1920,
  eventUrl,
  fitsTheWindow,
  organizerBackend,
  screenMeta,
  showsHeading,
} from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { registrationHandlers } from "@/features/registrations/fixtures/handlers"
import {
  ADD_TERM_PREVIEW,
  makeChangePreview,
  makeOwnChange,
  REPLACE_TERM_PREVIEW,
} from "@/features/registrations/fixtures/registrationChanges"
import {
  makeChangeForm,
  makeRegistrationDetail,
  TERM_AUGUST,
  TERM_JULY,
} from "@/features/registrations/fixtures/registrations"
import { NO_CANDIDATES, ORGANIZER_WISHES } from "@/features/registrations/fixtures/roommateWishes"

const REGISTRATION_ID = makeRegistrationDetail().id
const DETAIL = "/organizations/:organizationId/events/:eventId/registrations/:registrationId"
const CHANGES = `${DETAIL}/changes`
const WISHES = `${DETAIL}/roommate-wishes`
const REVIEW = "Kontrola změn přihlášky"
const NAME = "Anna Nováková"
const CANDIDATE = ORGANIZER_WISHES.candidates[0]!
const LONG_ROOMMATE_LIST = {
  candidates: Array.from({ length: 48 }, (_, index) => {
    const existing = ORGANIZER_WISHES.candidates[index % ORGANIZER_WISHES.candidates.length]!
    if (index < ORGANIZER_WISHES.candidates.length) return existing
    return {
      registrationId: `0190c0de-0000-7000-8000-${String(1000 + index).padStart(12, "0")}`,
      name:
        index === 7
          ? "Alexandria Konstantinopoulou von Hohenberg s velmi dlouhým příjmením, které se musí zalomit v úzkém dialogu"
          : `${existing.name} ${index + 1}`,
    }
  }),
  wishes: ORGANIZER_WISHES.wishes,
}
let managedChangePayload: unknown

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
    const breadcrumb = within(canvas.getByRole("navigation", { name: "breadcrumb" }))
    const listLink = breadcrumb.getByRole("link", { name: "Přihlášky" })
    const participantLink = breadcrumb.getByRole("link", { name: NAME })
    const currentPage = breadcrumb.getByText("Upravit přihlášku", {
      selector: '[aria-current="page"]',
    })
    await expect(listLink).toHaveAttribute("href", eventUrl("/registrations"))
    await expect(participantLink).toHaveAttribute(
      "href",
      eventUrl(`/registrations/${REGISTRATION_ID}`),
    )
    await expect(currentPage.tagName).toBe("SPAN")
    await expect(currentPage.closest("a")).toBeNull()
    await expect(canvas.getAllByText(NAME)).toHaveLength(1)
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

const LONG_PARTICIPANT_NAME =
  "Alexandria Konstantinopoulou von Hohenberg de Vries s mimořádně dlouhým jménem"

/** A long participant name wraps inside the breadcrumb on a narrow screen. */
export const LongNameOnNarrowViewport: Story = {
  globals: { viewport: { value: "mobile", isRotated: false }, theme: "light" },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(DETAIL), () =>
        HttpResponse.json(
          makeRegistrationDetail({
            firstName: "Alexandria Konstantinopoulou von Hohenberg de Vries",
            lastName: "s mimořádně dlouhým jménem",
          }),
        ),
      ),
    )
  },
  play: async ({ canvas }) => {
    await showsHeading("Upravit přihlášku")({ canvas })
    const breadcrumb = within(canvas.getByRole("navigation", { name: "breadcrumb" }))
    const participantLink = await breadcrumb.findByRole("link", { name: LONG_PARTICIPANT_NAME })
    await expect(participantLink).toBeVisible()
    const currentPage = breadcrumb.getByText("Upravit přihlášku", {
      selector: '[aria-current="page"]',
    })
    await expect(currentPage.tagName).toBe("SPAN")
    await expect(canvas.getAllByText(LONG_PARTICIPANT_NAME)).toHaveLength(1)
    await expect(participantLink.getBoundingClientRect().right).toBeLessThanOrEqual(
      window.innerWidth,
    )
    await fitsTheWindow()
  },
}

/** Organizer cards, fields and actions share the left-aligned form width. */
async function checkFormLayout({ canvas }: StoryContext, isMobile = false) {
  await showsHeading("Upravit přihlášku")({ canvas })
  await canvas.findByText("E-mail přihlášení")
  const form = canvas.getByRole("form", { name: "Úprava přihlášky" })
  const pageTitle = canvas.getByRole("heading", { level: 1, name: "Upravit přihlášku" })
  const cards = Array.from(form.querySelectorAll<HTMLElement>(":scope > [data-slot='card']"))
  await expect(cards.length).toBeGreaterThanOrEqual(4)
  const formRight = cards[0]!.getBoundingClientRect().right
  const formWidth = cards[0]!.getBoundingClientRect().width
  if (window.innerWidth >= 1440) {
    await expect(Math.abs(formWidth - 1152)).toBeLessThanOrEqual(1)
  } else {
    await expect(formWidth).toBeLessThanOrEqual(window.innerWidth - 48)
  }
  for (const card of cards) {
    await expect(Math.abs(card.getBoundingClientRect().width - formWidth)).toBeLessThanOrEqual(1)
    await expect(
      Math.abs(card.getBoundingClientRect().left - pageTitle.getBoundingClientRect().left),
    ).toBeLessThanOrEqual(1)
  }

  const emailLabel = canvas
    .getByText("E-mail přihlášení")
    .closest<HTMLElement>("[data-slot='field-label']")!
  const phoneField = canvas
    .getByRole("textbox", { name: "Telefon" })
    .closest<HTMLElement>("[data-slot='field']")!
  const phoneLabel = phoneField.querySelector<HTMLElement>("[data-slot='field-label']")!
  const emailControl = emailLabel.nextElementSibling as HTMLElement
  const phoneControl = phoneLabel.nextElementSibling as HTMLElement
  const emailRect = emailControl.getBoundingClientRect()
  const phoneRect = phoneControl.getBoundingClientRect()
  if (isMobile) {
    await expect(emailRect.bottom).toBeLessThanOrEqual(phoneLabel.getBoundingClientRect().top)
  } else {
    await expect(
      Math.abs(emailLabel.getBoundingClientRect().top - phoneLabel.getBoundingClientRect().top),
    ).toBeLessThanOrEqual(1)
    await expect(
      Math.abs(
        emailLabel.getBoundingClientRect().height - phoneLabel.getBoundingClientRect().height,
      ),
    ).toBeLessThanOrEqual(1)
    await expect(Math.abs(emailRect.top - phoneRect.top)).toBeLessThanOrEqual(1)
    await expect(Math.abs(emailRect.height - phoneRect.height)).toBeLessThanOrEqual(1)
  }

  const pairGrid = emailLabel.closest("[data-slot='field']")!.parentElement!
  await expect(getComputedStyle(pairGrid).gridTemplateColumns.split(" ").length).toBe(
    isMobile ? 1 : 2,
  )

  const submit = canvas.getByRole("button", { name: "Zkontrolovat změny" })
  await expect(Math.abs(submit.getBoundingClientRect().right - formRight)).toBeLessThanOrEqual(1)
  await fitsTheWindow()
}

/** The narrowest organizer desktop keeps both contact pairs side by side. */
export const LayoutAt1024: Story = {
  globals: { ...AT_1024, theme: "light" },
  play: (context) => checkFormLayout(context),
}

/** The organizer form retains its standard shell width at 1440 px. */
export const LayoutAt1440: Story = {
  globals: { ...AT_1440, theme: "light" },
  play: (context) => checkFormLayout(context),
}

/** The standard form width stays left-aligned on a wide desktop. */
export const LayoutAt1920: Story = {
  globals: { ...AT_1920, theme: "light" },
  play: (context) => checkFormLayout(context),
}

/** A narrow dark layout stacks the contact pairs without clipping the page. */
export const LayoutMobileDark: Story = {
  globals: { viewport: { value: "mobile", isRotated: false }, theme: "dark" },
  play: (context) => checkFormLayout(context, true),
}

/** The optional gender clear action stays on the label's row. */
export const GenderClearActionNearby: Story = {
  globals: { ...AT_1024, theme: "light" },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(`${DETAIL}/change-form`), () =>
        HttpResponse.json(makeChangeForm({ isGenderRequired: false })),
      ),
    )
  },
  play: async ({ canvas }) => {
    await showsHeading("Upravit přihlášku")({ canvas })
    await canvas.findByText("Pohlaví pro ubytování")
    const genderField = canvas.getByText("Pohlaví pro ubytování").closest("fieldset")!
    const clear = await canvas.findByRole("button", { name: "Zrušit výběr" })
    const label = genderField.querySelector<HTMLElement>('[data-slot="field-legend"] > span')!
    const labelRect = label.getBoundingClientRect()
    const clearRect = clear.getBoundingClientRect()
    await expect(
      Math.abs(labelRect.top + labelRect.height / 2 - (clearRect.top + clearRect.height / 2)),
    ).toBeLessThanOrEqual(1)
  },
}

const LONG_EMAIL = `${"very-long-address-segment-".repeat(4)}@example.com`

/** Long login email wraps, the Slovak prefix stays selected, and phone errors remain visible. */
export const LongEmailAndPhoneErrorMobileDark: Story = {
  globals: { viewport: { value: "mobile", isRotated: false }, theme: "dark" },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(DETAIL), () =>
        HttpResponse.json(makeRegistrationDetail({ email: LONG_EMAIL, phone: "+421 905 123 456" })),
      ),
    )
  },
  play: async ({ canvas }) => {
    await showsHeading("Upravit přihlášku")({ canvas })
    const email = await canvas.findByText(LONG_EMAIL)
    await expect(email).toBeVisible()
    await expect(email.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth)
    await expect(canvas.getByRole("combobox", { name: "Země a předvolba" })).toHaveTextContent(
      "+421",
    )
    const phone = canvas.getByRole("textbox", { name: "Telefon" })
    await expect(phone).toHaveValue("905 123 456")
    await userEvent.clear(phone)
    await userEvent.click(canvas.getByRole("button", { name: "Zkontrolovat změny" }))
    await expect(await canvas.findByText("Vyplňte telefon.")).toBeVisible()
    await fitsTheWindow()
  },
}

/** Organizer-edited wishes stay a draft until the shared change review is confirmed. */
export const ReviewRoommateWishes: Story = {
  beforeEach: ({ msw }) => {
    managedChangePayload = undefined
    msw.use(
      http.post(apiUrl(CHANGES), async ({ request }) => {
        managedChangePayload = await request.json()
        return HttpResponse.json(
          makeOwnChange({
            status: "applied",
            kinds: ["roommates"],
            author: { role: "organizer", name: "Petr Svoboda" },
            summary: {
              ...makeChangePreview().summary,
              roommates: {
                original: ORGANIZER_WISHES.wishes,
                proposed: [CANDIDATE],
              },
            },
          }),
        )
      }),
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Upravit výběr" }))
    const picker = within(await screen.findByRole("dialog", { name: "Výběr spolubydlících" }))
    await userEvent.click(picker.getByRole("checkbox", { name: CANDIDATE.name }))
    await userEvent.click(picker.getByRole("checkbox", { name: "Barbora Kučerová" }))
    await userEvent.click(picker.getByRole("button", { name: "Použít výběr" }))

    await userEvent.click(await canvas.findByRole("button", { name: "Zkontrolovat změny" }))
    const reviewDialog = within(await screen.findByRole("dialog"))
    await waitFor(async () => {
      await expect(reviewDialog.getByText("Barbora Kučerová, Kristýna Dvořáková")).toBeVisible()
      await expect(reviewDialog.getByText("Kristýna Dvořáková, Adéla Horáková")).toBeVisible()
    })
    await userEvent.click(reviewDialog.getByRole("button", { name: "Potvrdit změnu" }))
    await waitFor(() =>
      expect(managedChangePayload).toMatchObject({
        roommateRegistrationIds: [
          ORGANIZER_WISHES.wishes[1]!.registrationId,
          CANDIDATE.registrationId,
        ],
        expectedRoommateRegistrationIds: ORGANIZER_WISHES.wishes.map(
          (person) => person.registrationId,
        ),
        expectedVersion: 0,
      }),
    )
  },
}

/** Closing the picker discards checkbox changes; the registration remains untouched. */
export const CancelRoommateDraft: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Upravit výběr" }))
    const picker = within(await screen.findByRole("dialog", { name: "Výběr spolubydlících" }))
    await userEvent.click(picker.getByRole("checkbox", { name: CANDIDATE.name }))
    await userEvent.click(picker.getByRole("button", { name: "Zrušit" }))
    await expect(await canvas.findByText("Barbora Kučerová")).toBeVisible()
    await expect(canvas.getByText("Kristýna Dvořáková")).toBeVisible()
    await expect(canvas.queryByText(CANDIDATE.name)).not.toBeInTheDocument()
  },
}

/** Long results and names stay inside the dialog; only participant results scroll. */
export const RoommatePickerLongList: Story = {
  beforeEach: ({ msw }) => {
    msw.use(http.get(apiUrl(WISHES), () => HttpResponse.json(LONG_ROOMMATE_LIST)))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Upravit výběr" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Výběr spolubydlících" }))
    const title = dialog.getByRole("heading", { name: "Výběr spolubydlících" })
    const count = dialog.getByText("Vybráno: 2")
    const footer = dialog.getByRole("button", { name: "Použít výběr" })
    const search = dialog.getByRole("searchbox", { name: "Hledat účastníka" })
    const content = title.closest('[data-slot="dialog-content"]')!
    await expect(getComputedStyle(content).display).toBe("flex")
    await expect(getComputedStyle(content).maxHeight).not.toBe("none")
    await expect(title.getBoundingClientRect().height).toBeGreaterThan(0)
    await expect(title.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    await waitFor(async () => {
      await expect(title).toBeVisible()
      await expect(count).toBeVisible()
      await expect(footer).toBeVisible()
    })
    await expect(dialog.getByRole("checkbox", { name: "Barbora Kučerová" })).toBeChecked()
    await expect(dialog.getByRole("checkbox", { name: "Kristýna Dvořáková" })).toBeChecked()
    await expect(dialog.queryByText("Zatím jste nikoho nevybrali")).not.toBeInTheDocument()

    const wrapper = search.parentElement!
    search.focus()
    await expect(wrapper.matches(":focus-within")).toBe(true)
    await expect(getComputedStyle(search).backgroundColor).toBe("rgba(0, 0, 0, 0)")
    await expect(getComputedStyle(search).borderWidth).toBe("0px")
    await expect(getComputedStyle(wrapper).boxShadow).not.toBe("none")

    await userEvent.type(search, "tohle nenajde nikoho")
    await expect(dialog.getByText("Nikdo nenalezen.")).toBeVisible()
    await userEvent.clear(search)

    const longName = dialog.getByRole("checkbox", {
      name: /Alexandria Konstantinopoulou von Hohenberg/,
    })
    await expect(longName).toBeVisible()
    const list = longName.closest("fieldset")!.parentElement!
    await expect(list.scrollHeight).toBeGreaterThan(list.clientHeight)
    const oldScrollTop = list.scrollTop
    list.scrollTop = list.scrollHeight
    await expect(list.scrollTop).toBeGreaterThan(oldScrollTop)
    await expect(title.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    await expect(footer.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)

    const selectable = dialog.getByRole("checkbox", { name: CANDIDATE.name })
    selectable.focus()
    await userEvent.keyboard(" ")
    await expect(selectable).toBeChecked()
    await expect(dialog.getByText("Vybráno: 3")).toBeVisible()
    await userEvent.click(dialog.getByRole("button", { name: "Zrušit" }))
    await expect(await canvas.findByText("Barbora Kučerová")).toBeVisible()
    await expect(canvas.queryByText(CANDIDATE.name)).not.toBeInTheDocument()
  },
}

/** Mobile dark mode keeps the picker header and actions within a narrow viewport. */
export const RoommatePickerMobile: Story = {
  globals: { viewport: { value: "mobile360x520", isRotated: false }, theme: "dark" },
  beforeEach: ({ msw }) => {
    msw.use(http.get(apiUrl(WISHES), () => HttpResponse.json(LONG_ROOMMATE_LIST)))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Upravit výběr" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Výběr spolubydlících" }))
    const title = dialog.getByRole("heading", { name: "Výběr spolubydlících" })
    const footer = dialog.getByRole("button", { name: "Použít výběr" })
    await waitFor(async () => {
      await expect(title).toBeVisible()
      await expect(footer).toBeVisible()
    })
    await expect(title.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    await expect(footer.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    )
  },
}

/** A short desktop viewport keeps the full picker controls available in dark mode. */
export const RoommatePickerLowViewport: Story = {
  globals: { viewport: { value: "organizer1024x560", isRotated: false }, theme: "dark" },
  beforeEach: ({ msw }) => {
    msw.use(http.get(apiUrl(WISHES), () => HttpResponse.json(LONG_ROOMMATE_LIST)))
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Upravit výběr" }))
    const dialog = within(await screen.findByRole("dialog", { name: "Výběr spolubydlících" }))
    const title = dialog.getByRole("heading", { name: "Výběr spolubydlících" })
    const footer = dialog.getByRole("button", { name: "Použít výběr" })
    const longName = dialog.getByRole("checkbox", {
      name: /Alexandria Konstantinopoulou von Hohenberg/,
    })
    const list = longName.closest("fieldset")!.parentElement!
    await expect(list.scrollHeight).toBeGreaterThan(list.clientHeight)
    await expect(title.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    await expect(footer.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)
  },
}

/** A confirmed registration with no peers has a useful empty state in the card. */
export const NoRoommateCandidates: Story = {
  beforeEach: ({ msw }) => {
    msw.use(http.get(apiUrl(WISHES), () => HttpResponse.json(NO_CANDIDATES)))
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText("Na akci zatím nejsou další potvrzení účastníci."),
    ).toBeVisible()
  },
}

export const RoommateWishesLoading: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...neverAnswer("get", WISHES))
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("status", { name: "Načítání spolubydlících" }),
    ).toBeVisible()
  },
}

export const RoommateWishesLoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", WISHES))
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "Zkusit znovu" })).toBeVisible()
  },
}

/** The shared form card and its edit action stay usable at a narrow dark viewport. */
export const RoommateWishesDarkMobile: Story = {
  globals: { viewport: { value: "mobile", isRotated: false }, theme: "dark" },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Přání na spolubydlící")).toBeVisible()
    await expect(await canvas.findByRole("button", { name: "Upravit výběr" })).toBeVisible()
    await expect(canvas.getByText("Jde o přání, společný pokoj není zaručen.")).toBeVisible()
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
