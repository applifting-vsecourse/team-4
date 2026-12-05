import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  NO_NEEDS,
  type RegistrationResult,
  type SelectableTerm,
} from "@/features/registrations/api/registrationSchemas"
import { PublicRegistration } from "@/features/registrations/components/PublicRegistration"
import { SCHOOL } from "@/features/registrations/fixtures/questions"

const { post, FakeHTTPError } = vi.hoisted(() => {
  class FakeHTTPError extends Error {
    constructor(
      public response: { status: number },
      public data: unknown,
    ) {
      super("HTTP error")
    }
  }
  return { post: vi.fn(), FakeHTTPError }
})

vi.mock("@/lib/api-client", () => ({
  api: { post: (...args: unknown[]) => post(...args) as unknown },
  HTTPError: FakeHTTPError,
}))

const T1 = "0190c0de-0000-7000-8000-000000000011"
const T2 = "0190c0de-0000-7000-8000-000000000012"

const TERMS: SelectableTerm[] = [
  {
    id: T1,
    label: "1. turnus",
    startDate: "2027-07-01",
    endDate: "2027-07-07",
    priceMinor: 450_050,
  },
  { id: T2, label: "2. turnus", startDate: "2027-07-15", endDate: "2027-07-21", priceMinor: 0 },
]

const RESULT: RegistrationResult = {
  id: "0190c0de-0000-7000-8000-000000000099",
  receivedAt: "2026-10-20T12:03:00.000Z",
  event: { name: "Letní tábor", location: "Jizerka" },
  firstName: "Jana",
  lastName: "Nováková",
  email: "jana@example.com",
  phone: "+420777123456",
  terms: [
    {
      termId: T1,
      label: "1. turnus",
      startDate: "2027-07-01",
      endDate: "2027-07-07",
      priceMinor: 450_050,
      status: "confirmed",
    },
    {
      termId: T2,
      label: "2. turnus",
      startDate: "2027-07-15",
      endDate: "2027-07-21",
      priceMinor: 0,
      status: "waitlisted",
    },
  ],
  selectedPriceMinor: 450_050,
  amountDueMinor: 450_050,
  paymentInstructions: {
    amountMinor: 450_050,
    variableSymbol: "2027094",
    account: { prefix: null, number: "2501234567", bankCode: "2010" },
    // 28 June 2027, 10:00 in Prague.
    reminderAt: "2027-06-28T08:00:00.000Z",
  },
  paymentLinkToken: "d".repeat(64),
}

/** The value next to a label in the payment summary, Intl's no-break spaces as plain ones. */
const valueOf = (label: string) =>
  screen
    .getByText(label, { selector: "dt" })
    .nextElementSibling?.textContent?.replace(/\u00a0/g, " ")

/** The summary still shows the typed contact (S5-T08 recaps each value on its own row). */
const expectContactKept = () => {
  expect(screen.getByText("Jana Nováková")).toBeInTheDocument()
  expect(screen.getByText("jana@example.com")).toBeInTheDocument()
}

const respondWith = (body: unknown) => ({ json: () => Promise.resolve(body) })
const failWith = (status: number, body: unknown) => ({
  json: () => Promise.reject(new FakeHTTPError({ status }, body)),
})

function renderForm(terms: SelectableTerm[] = TERMS, conditions = "", isGenderRequired = false) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <PublicRegistration
        publicId="abcdefghijkl"
        terms={terms}
        conditions={conditions}
        isGenderRequired={isGenderRequired}
      />
    </QueryClientProvider>,
  )
}

const user = userEvent.setup()

// The form runs in four steps (S5-T03); its current one is the only h2 of the form.
const currentStep = () => screen.getByRole("heading", { level: 2 }).textContent

/** „Pokračovat“; waits until the next step opens or the form shows why it cannot. */
async function next() {
  const before = currentStep()
  await user.click(screen.getByRole("button", { name: "Pokračovat" }))
  await waitFor(() =>
    expect(
      currentStep() !== before || document.querySelector('[aria-invalid="true"]') !== null,
    ).toBe(true),
  )
}

/** Moves on to the step; false when a step on the way stops at a problem. */
async function goToStep(title: string) {
  for (let move = 0; move < 4 && currentStep() !== title; move++) {
    const before = currentStep()
    await next()
    if (currentStep() === before) return false
  }
  return currentStep() === title
}

/** Walks to the last step and sends, unless a step on the way stops at a problem. */
async function send() {
  if (await goToStep("Souhrn a odeslání")) {
    await user.click(screen.getByRole("button", { name: "Odeslat přihlášku" }))
  }
}

/** The contact, then the transport each way that „Doplňující údaje“ requires (S5-03). */
async function fillContact(phone = "+420 777 123 456") {
  await goToStep("Účastník a kontakt")
  await user.type(screen.getByLabelText(/^Jméno/), "Jana")
  await user.type(screen.getByLabelText(/^Příjmení/), "Nováková")
  await user.type(screen.getByLabelText(/^E-mail/), "jana@example.com")
  await user.type(screen.getByLabelText(/^Telefon/), phone)
  // A contact the step refuses stays on screen for the test to check.
  await fillTransport()
}

/** On to „Doplňující údaje“ and the shared transport each way, unless a step stops on the way. */
async function fillTransport() {
  if (!(await goToStep("Doplňující údaje"))) return
  await chooseTransport("Doprava tam", "Společná doprava")
  await chooseTransport("Doprava zpět", "Společná doprava")
}

async function chooseTransport(direction: string, choice: string) {
  await user.click(
    within(screen.getByRole("radiogroup", { name: direction })).getByRole("radio", {
      name: choice,
    }),
  )
}

const total = () =>
  within(screen.getByRole("region", { name: "Cena vybraných termínů" })).getAllByText(/Kč/)[0]

const sentBody = (call = 0) =>
  (post.mock.calls[call] as [string, { json: Record<string, unknown> }])[1].json

beforeEach(() => {
  post.mockReset()
  // jsdom lacks what Radix Select and scrolling to a field rely on.
  Element.prototype.hasPointerCapture = () => false
  Element.prototype.releasePointerCapture = () => undefined
  Element.prototype.scrollIntoView = () => undefined
})

afterEach(() => {
  delete (Element.prototype as Partial<Element>).hasPointerCapture
  delete (Element.prototype as Partial<Element>).releasePointerCapture
  delete (Element.prototype as Partial<Element>).scrollIntoView
  vi.restoreAllMocks()
})

describe("selecting terms", () => {
  it("lists every term with its dates and price and nothing about availability", () => {
    renderForm()

    expect(screen.getByLabelText(/1\. turnus/)).toBeInTheDocument()
    expect(screen.getByText("1. 7. – 7. 7. 2027")).toBeInTheDocument()
    expect(screen.getByText("4 500,50 Kč")).toBeInTheDocument()
    expect(screen.getByLabelText(/2\. turnus/).closest("div")).toHaveTextContent("0 Kč")
    expect(screen.queryByText(/volná|obsazen|kapacit|lůžk|náhradník/i)).not.toBeInTheDocument()
  })

  it("sums the selected terms exactly after every change, starting at 0 Kč", async () => {
    renderForm()
    expect(total()).toHaveTextContent("0 Kč")

    await user.click(screen.getByLabelText(/1\. turnus/))
    expect(total()).toHaveTextContent("4 500,50 Kč")
    await user.click(screen.getByLabelText(/2\. turnus/))
    expect(total()).toHaveTextContent("4 500,50 Kč")
    await user.click(screen.getByLabelText(/1\. turnus/))
    expect(total()).toHaveTextContent("0 Kč")
    expect(
      screen.getByText("Účast a platební údaje uvidíte po odeslání přihlášky."),
    ).toBeInTheDocument()
  })

  it("shows only the amount in the price bar, its name left to assistive tech (S5-T08)", () => {
    renderForm()

    expect(total()).toBeVisible()
    expect(screen.getByText("Cena vybraných termínů")).toHaveClass("sr-only")
  })

  it("explains that nothing can be submitted without terms", () => {
    renderForm([])

    expect(screen.getByText("Akce nemá termíny k výběru")).toBeInTheDocument()
    expect(screen.getByText(/Pořadatel zatím nevypsal žádný termín/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Odeslat přihlášku" })).not.toBeInTheDocument()
  })
})

describe("validation", () => {
  it("checks each step before the next, shows each problem at its field and keeps what was filled in", async () => {
    renderForm()

    await next()
    expect(await screen.findByText("Vyberte alespoň jeden termín.")).toBeInTheDocument()
    expect(currentStep()).toBe("Termíny")

    await user.click(screen.getByLabelText(/1\. turnus/))
    await next()
    await user.type(screen.getByLabelText(/^Jméno/), "Jana")
    await user.type(screen.getByLabelText(/^E-mail/), "jana@")
    await next()

    expect(currentStep()).toBe("Účastník a kontakt")
    expect(screen.getByText("Vyplňte příjmení.")).toBeInTheDocument()
    expect(screen.getByText("Zadejte platný e-mail.")).toBeInTheDocument()
    expect(screen.getByText("Vyplňte telefon.")).toBeInTheDocument()
    expect(screen.getByLabelText(/^Jméno/)).toHaveValue("Jana")
    expect(post).not.toHaveBeenCalled()
  })

  it.each(["123", "+420 12"])("refuses the phone %s", async (phone) => {
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact(phone)

    await send()

    expect(
      await screen.findByText(
        "Zadejte platné telefonní číslo pro vybranou zemi, např. 777 123 456.",
      ),
    ).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it.each([
    ["+420 777 123 456", "+420777123456"],
    ["777 123 456", "+420777123456"],
    ["+421 905 123 456", "+421905123456"],
    ["+44 7911 123456", "+447911123456"],
  ])("sends the phone %s as %s", async (phone, e164) => {
    post.mockReturnValue(respondWith(RESULT))
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact(phone)

    await send()

    await screen.findByText("Přihláška je uložená")
    expect(sentBody()).toMatchObject({ phone: e164 })
  })
})

describe("usability (S4-C03)", () => {
  it("offers Czechia with +420 and takes the prefix of another chosen country", async () => {
    post.mockReturnValue(respondWith(RESULT))
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await goToStep("Účastník a kontakt")
    const country = screen.getByRole("combobox", { name: "Země a předvolba" })
    expect(country).toHaveTextContent("🇨🇿 +420")

    await user.click(country)
    await user.click(await screen.findByRole("option", { name: /Slovensko/ }))
    expect(country).toHaveTextContent("🇸🇰 +421")

    await fillContact("905 123 456")
    await send()
    await screen.findByText("Přihláška je uložená")
    expect(sentBody()).toMatchObject({ phone: "+421905123456" })
  })

  it("keeps a prefix typed by hand while it is typed", async () => {
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await goToStep("Účastník a kontakt")
    const phone = screen.getByLabelText(/^Telefon/)
    await user.type(phone, "+421905")
    expect(phone).toHaveValue("+421905")
    expect(screen.getByRole("combobox", { name: "Země a předvolba" })).toHaveTextContent("🇸🇰 +421")
  })

  it("keeps the digits of a number typed with its prefix when the country is changed", async () => {
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await goToStep("Účastník a kontakt")
    const phone = screen.getByLabelText(/^Telefon/)
    await user.type(phone, "+421 905 123 456")

    await user.click(screen.getByRole("combobox", { name: "Země a předvolba" }))
    await user.click(await screen.findByRole("option", { name: /Česko/ }))

    expect(phone).toHaveValue("905123456")
    expect(screen.getByRole("combobox", { name: "Země a předvolba" })).toHaveTextContent("+420")
  })

  it("marks required fields without a redundant form-wide note", async () => {
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await goToStep("Účastník a kontakt")
    expect(screen.queryByText(/Pole označená hvězdičkou/)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/^Jméno/)).toBeRequired()
    expect(screen.getByLabelText(/^E-mail/)).toBeRequired()
    expect(screen.getByLabelText(/^Telefon/)).toBeRequired()
  })

  it("moves focus to the first invalid field and keeps the other values", async () => {
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await goToStep("Účastník a kontakt")
    await user.type(screen.getByLabelText(/^Jméno/), "Jana")
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll

    await next()

    await waitFor(() => expect(screen.getByLabelText(/^Příjmení/)).toHaveFocus())
    expect(scroll).toHaveBeenCalled()
    expect(screen.getByLabelText(/^Jméno/)).toHaveValue("Jana")
    // The done step keeps its selection, summed up above the current one.
    expect(screen.getByText("1. turnus")).toBeInTheDocument()
  })

  it("scrolls without animation when the system asks for reduced motion", async () => {
    window.matchMedia = vi.fn((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
    })) as unknown as typeof window.matchMedia
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    try {
      renderForm()
      await user.click(screen.getByLabelText(/1\. turnus/))
      await goToStep("Účastník a kontakt")
      await next()

      await waitFor(() => expect(scroll).toHaveBeenCalledTimes(2))
      for (const [options] of scroll.mock.calls as [ScrollIntoViewOptions][]) {
        expect(options.behavior).toBe("auto")
      }
    } finally {
      delete (window as Partial<Window>).matchMedia
    }
  })

  it("keeps every value when going back to a done step and on again", async () => {
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()
    await user.click(screen.getByRole("button", { name: "Změnit termíny" }))
    expect(currentStep()).toBe("Termíny")
    expect(screen.getByLabelText(/1\. turnus/)).toBeChecked()

    await next()
    expect(screen.getByLabelText(/^Jméno/)).toHaveValue("Jana")
    await user.click(screen.getByRole("button", { name: "Zpět" }))
    expect(currentStep()).toBe("Termíny")
  })

  it("recaps every value before sending and changes one part without losing the rest (S5-T08)", async () => {
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()
    await chooseTransport("Doprava zpět", "Vlastní doprava")
    await user.click(screen.getByRole("checkbox", { name: "Vegetariánská" }))
    await user.type(screen.getByLabelText("Zdravotní omezení"), "Astma")
    expect(await goToStep("Souhrn a odeslání")).toBe(true)

    expectContactKept()
    expect(valueOf("Telefon")).toBe("+420 777 123 456")
    expect(valueOf("Doprava tam")).toBe("Společná doprava")
    expect(valueOf("Doprava zpět")).toBe("Vlastní doprava")
    expect(screen.getByText("Vegetariánská")).toBeInTheDocument()
    expect(screen.queryByText("Doplněno")).not.toBeInTheDocument()
    // Health stays folded until asked for.
    expect(screen.queryByText("Astma")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Zobrazit zdravotní omezení" }))
    expect(screen.getByText("Astma")).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Změnit účastník a kontakt" }))
    expect(currentStep()).toBe("Účastník a kontakt")
    expect(screen.getByLabelText(/^Jméno/)).toHaveValue("Jana")
    expect(await goToStep("Souhrn a odeslání")).toBe(true)
    expect(valueOf("Doprava zpět")).toBe("Vlastní doprava")
  })
})

describe("the organizer's questions (#485)", () => {
  it("asks for the answer to a required question before the summary opens", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PublicRegistration
          publicId="abcdefghijkl"
          terms={TERMS}
          conditions=""
          questions={[SCHOOL]}
        />
      </QueryClientProvider>,
    )
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()
    await goToStep("Doplňující údaje")

    await next()

    expect(await screen.findByText("Vyberte odpověď.")).toBeInTheDocument()
    expect(currentStep()).toBe("Doplňující údaje")
    await user.click(screen.getByRole("radio", { name: "ZŠ Dubová" }))
    await next()
    expect(currentStep()).toBe("Souhrn a odeslání")
  })
})

describe("the gender answer (F64)", () => {
  it("is not shown when room assignment does not use gender and sends no answer", async () => {
    post.mockReturnValue(respondWith(RESULT))
    renderForm()
    expect(screen.queryByText("Pohlaví pro ubytování")).not.toBeInTheDocument()
    expect(screen.queryByRole("region", { name: "Otázky k účasti" })).not.toBeInTheDocument()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()

    await send()

    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
    expect(sentBody()).toMatchObject({ gender: null })
  })

  it("requires an answer when rooms split by gender and accepts Nechci uvést", async () => {
    post.mockReturnValue(respondWith(RESULT))
    renderForm(TERMS, "", true)
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()

    await send()
    expect(
      await screen.findByText("Vyberte odpověď, i kdyby to mělo být „Nechci uvést“."),
    ).toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: "Žena" }))
    await user.click(screen.getByRole("radio", { name: "Nechci uvést" }))
    expect(screen.getByRole("radio", { name: "Žena" })).not.toBeChecked()
    expect(screen.getByRole("radio", { name: "Nechci uvést" })).toBeChecked()
    await fillTransport()
    await send()
    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
    expect(sentBody()).toMatchObject({ gender: "undisclosed" })
  })

  it("asks for the own words only with Jiná odpověď and sends them trimmed", async () => {
    post.mockReturnValue(respondWith(RESULT))
    renderForm(TERMS, "", true)
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()
    const wordsField = { name: "Vlastní odpověď (nepovinné)" }
    expect(screen.queryByRole("textbox", wordsField)).not.toBeInTheDocument()

    await user.click(screen.getByRole("radio", { name: "Jiná odpověď" }))
    await user.type(screen.getByRole("textbox", wordsField), "  nebinární ")
    await fillTransport()
    await send()

    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
    expect(sentBody()).toMatchObject({ gender: "other", genderOther: "nebinární" })
  })

  it("drops the own words with another answer", async () => {
    post.mockReturnValue(respondWith(RESULT))
    renderForm(TERMS, "", true)
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()

    await user.click(screen.getByRole("radio", { name: "Jiná odpověď" }))
    await user.type(
      screen.getByRole("textbox", { name: "Vlastní odpověď (nepovinné)" }),
      "nebinární",
    )
    await user.click(screen.getByRole("radio", { name: "Žena" }))
    expect(
      screen.queryByRole("textbox", { name: "Vlastní odpověď (nepovinné)" }),
    ).not.toBeInTheDocument()
    await fillTransport()
    await send()

    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
    expect(sentBody()).toMatchObject({ gender: "female", genderOther: null })
  })
})

describe("submitting", () => {
  it("sends the selection once, shows progress, then the stored result of each term", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockReturnValue(undefined)
    let resolve: ((body: unknown) => void) | undefined
    post.mockReturnValue({ json: () => new Promise((r) => (resolve = r)) })
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await user.click(screen.getByLabelText(/2\. turnus/))
    await fillContact()

    await send()
    const pending = screen.getByRole("button", { name: "Odesílám přihlášku…" })
    expect(pending).toBeDisabled()
    await user.click(pending)
    expect(screen.queryByText("Přihláška je uložená")).not.toBeInTheDocument()
    resolve?.(RESULT)

    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" })
    expect(screen.getByRole("heading", { name: "Přihláška je uložená" })).toHaveFocus()
    expect(post).toHaveBeenCalledTimes(1)
    expect(post.mock.calls[0]?.[0]).toBe("public/events/abcdefghijkl/registrations")
    expect(sentBody()).toMatchObject({
      firstName: "Jana",
      lastName: "Nováková",
      email: "jana@example.com",
      termIds: [T1, T2],
    })
    expect(sentBody()).not.toHaveProperty("priceMinor")
    const terms = screen.getAllByRole("listitem")
    expect(within(terms[0]!).getByText("Potvrzeno")).toBeInTheDocument()
    expect(within(terms[1]!).getByText("Náhradník")).toBeInTheDocument()
    expect(
      screen.getByText("Pokud se místo uvolní a bude vám přiděleno, dáme vám vědět e-mailem."),
    ).toBeInTheDocument()
    expect(screen.getByText(/20\. 10\. 2026 14:03/)).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Letní tábor" })).toBeInTheDocument()
    // Payment summary: the whole selection, what the confirmed terms owe, and the stored instructions.
    expect(valueOf("Cena potvrzených termínů")).toBe("4 500,50 Kč")
    expect(valueOf("Zbývá zaplatit")).toBe("4 500,50 Kč")
    expect(valueOf("Datum připomenutí platby")).toBe("28. 6. 2027")
    expect(valueOf("Číslo účtu")).toBe("2501234567/2010")
    expect(valueOf("Variabilní symbol")).toBe("2027094")
    expect(screen.queryByText(/splatnost/i)).not.toBeInTheDocument()
    // The QR and link to pay this registration are offered right away (F21-1).
    expect(screen.getByRole("img", { name: "QR kód s odkazem na platbu" })).toBeInTheDocument()
    expect(
      screen.getByText(`${window.location.origin}/platba/${"d".repeat(64)}`),
    ).toBeInTheDocument()
    // No session is opened: other registrations stay behind the magic link.
    expect(screen.getByRole("link", { name: "Moje přihlášky" })).toHaveAttribute(
      "href",
      "/my-registrations",
    )
  })

  it("sends transport, diet and health once for the whole registration", async () => {
    post.mockReturnValue(respondWith(RESULT))
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await user.click(screen.getByLabelText(/2\. turnus/))
    await fillContact()
    await chooseTransport("Doprava zpět", "Vlastní doprava")
    await user.click(screen.getByRole("checkbox", { name: "Bezlaktózová" }))
    await user.click(screen.getByRole("checkbox", { name: "Vegetariánská" }))
    await user.type(screen.getByLabelText("Zdravotní omezení"), " Astma ")

    await send()

    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
    expect(sentBody().needs).toEqual({
      ...NO_NEEDS,
      transportThere: "shared",
      transportBack: "own",
      diet: ["vegetarian", "lactose_free"],
      health: "Astma",
    })
  })

  it("sends the optional needs left empty as not provided, never as “Bez omezení”", async () => {
    post.mockReturnValue(respondWith(RESULT))
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()

    await send()

    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
    expect(sentBody().needs).toEqual({
      ...NO_NEEDS,
      transportThere: "shared",
      transportBack: "shared",
    })
  })

  it("asks for the transport each way before the summary opens (S5-03)", async () => {
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await goToStep("Účastník a kontakt")
    await user.type(screen.getByLabelText(/^Jméno/), "Jana")
    await user.type(screen.getByLabelText(/^Příjmení/), "Nováková")
    await user.type(screen.getByLabelText(/^E-mail/), "jana@example.com")
    await user.type(screen.getByLabelText(/^Telefon/), "777 123 456")
    await goToStep("Doplňující údaje")
    await chooseTransport("Doprava tam", "Vlastní doprava")

    await next()

    expect(currentStep()).toBe("Doplňující údaje")
    expect(await screen.findByText("Vyberte vlastní, nebo společnou dopravu zpět.")).toBeVisible()
    expect(post).not.toHaveBeenCalled()
  })

  it("shows a new registration waiting for the organizer in every term, with nothing owed (S3-01)", async () => {
    post.mockReturnValue(
      respondWith({
        ...RESULT,
        terms: RESULT.terms.map((term) => ({ ...term, status: "pending" })),
        amountDueMinor: 0,
        paymentInstructions: null,
        paymentLinkToken: null,
      }),
    )
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()
    await send()

    expect(await screen.findByText(/Zatím nic neplaťte/)).toBeInTheDocument()
    expect(screen.getAllByText("Čeká na rozhodnutí organizátora")).toHaveLength(2)
    expect(screen.queryByText("Zbývá zaplatit")).not.toBeInTheDocument()
    expect(screen.queryByText("Datum připomenutí platby")).not.toBeInTheDocument()
    expect(screen.queryByText("Variabilní symbol")).not.toBeInTheDocument()
    expect(
      screen.queryByRole("img", { name: "QR kód s odkazem na platbu" }),
    ).not.toBeInTheDocument()
  })

  it("keeps the form after a failure and retries with the same submission key", async () => {
    post.mockReturnValueOnce(failWith(500, { message: "Internal server error" }))
    post.mockReturnValueOnce(respondWith(RESULT))
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()

    await send()
    expect(await screen.findByText(/Přihlášku se nepodařilo odeslat/)).toBeInTheDocument()
    expect(screen.queryByText("Přihláška je uložená")).not.toBeInTheDocument()
    expectContactKept()
    expect(screen.getAllByText("1. turnus").length).toBeGreaterThan(0)

    await send()

    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
    expect(sentBody(1).submissionKey).toBe(sentBody(0).submissionKey)
  })

  it("says a registration exists for the e-mail without showing any of it", async () => {
    post.mockReturnValue(
      failWith(409, {
        statusCode: 409,
        code: "already_registered",
        field: "email",
        message: "Přihláška s tímto e-mailem na tuto akci již existuje.",
      }),
    )
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()

    await send()

    expect(await screen.findByText("Přihláška s tímto e-mailem již existuje")).toBeInTheDocument()
    expect(screen.queryByText("Potvrzeno")).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Vyžádat přihlašovací odkaz" })).toHaveAttribute(
      "href",
      "/my-registrations",
    )
    expectContactKept()
  })

  it("explains a refused submit to an event that is not open", async () => {
    post.mockReturnValue(failWith(404, { statusCode: 404, code: "event_unavailable" }))
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()

    await send()

    expect(await screen.findByText("Přihlašování není dostupné")).toBeInTheDocument()
    expect(screen.queryByText("Přihláška je uložená")).not.toBeInTheDocument()
  })

  it("puts a refused term selection at the terms", async () => {
    post.mockReturnValue(
      failWith(400, {
        code: "term_unknown",
        field: "termIds",
        message: "Vyberte termíny této akce.",
      }),
    )
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()

    await send()

    expect(await screen.findByText("Vyberte termíny této akce.")).toBeInTheDocument()
    expect(currentStep()).toBe("Termíny")
  })

  it("puts changed questions at the step with the answers", async () => {
    post.mockReturnValue(
      failWith(409, {
        code: "questions_changed",
        message: "Otázky přihlášky se mezitím změnily. Zkontrolujte odpovědi a odešlete je znovu.",
      }),
    )
    renderForm()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()

    await send()

    expect(await screen.findByText(/Otázky přihlášky se mezitím změnily/)).toBeInTheDocument()
    expect(currentStep()).toBe("Doplňující údaje")
  })
})

describe("participation terms (F07)", () => {
  const CONDITIONS = "Záloha je splatná do 7 dnů.\nPři stornu do 30 dnů vracíme celou zálohu."
  const CHECKBOX = { name: /Potvrzuji, že jsem si přečetl\/a podmínky účasti/ }

  // The terms are read and confirmed on the last step, before sending.
  async function fillValid() {
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()
    await goToStep("Souhrn a odeslání")
  }

  it("offers neither checkbox nor link when the event has no terms, and sends without a confirmation", async () => {
    post.mockReturnValue(respondWith(RESULT))
    renderForm(TERMS, "  \n ")
    await fillValid()
    expect(screen.queryByRole("checkbox", CHECKBOX)).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "podmínky účasti" })).not.toBeInTheDocument()

    await send()

    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
  })

  it("starts with an unchecked checkbox and the text collapsed", async () => {
    renderForm(TERMS, CONDITIONS)
    await fillValid()

    expect(screen.getByRole("checkbox", CHECKBOX)).not.toBeChecked()
    expect(screen.getByRole("button", { name: "podmínky účasti" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
    expect(screen.queryByText(/Záloha je splatná/)).not.toBeInTheDocument()
  })

  it("opens and closes the text without losing typed values or ticking the checkbox", async () => {
    renderForm(TERMS, CONDITIONS)
    await fillValid()

    await user.click(screen.getByRole("button", { name: "podmínky účasti" }))
    expect(screen.getByText(/Záloha je splatná/)).toBeVisible()
    expect(screen.getByRole("checkbox", CHECKBOX)).not.toBeChecked()

    await user.click(screen.getByRole("button", { name: "podmínky účasti" }))
    expect(screen.queryByText(/Záloha je splatná/)).not.toBeInTheDocument()
    expectContactKept()
  })

  it("does not send without the confirmation and explains what to do", async () => {
    renderForm(TERMS, CONDITIONS)
    await fillValid()

    await send()

    expect(await screen.findByText("Potvrďte, že jste si přečetli podmínky účasti.")).toBeVisible()
    expect(post).not.toHaveBeenCalled()
    expectContactKept()
  })

  it("sends the confirmation once ticked, without opening the text", async () => {
    post.mockReturnValue(respondWith(RESULT))
    renderForm(TERMS, CONDITIONS)
    await fillValid()
    await user.click(screen.getByRole("checkbox", CHECKBOX))

    await send()

    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
    expect(sentBody()).toMatchObject({ conditionsConfirmed: true })
  })

  it("puts a refusal by the server at the checkbox", async () => {
    post.mockReturnValue(
      failWith(400, {
        code: "conditions_unconfirmed",
        field: "conditionsConfirmed",
        message: "Potvrďte, že jste si přečetli podmínky účasti.",
      }),
    )
    renderForm(TERMS, CONDITIONS)
    await fillValid()
    await user.click(screen.getByRole("checkbox", CHECKBOX))

    await send()

    expect(await screen.findByText("Potvrďte, že jste si přečetli podmínky účasti.")).toBeVisible()
  })

  it("asks for a reload when the terms appeared after the form loaded", async () => {
    post.mockReturnValue(
      failWith(400, {
        code: "conditions_unconfirmed",
        message: "Potvrďte, že jste si přečetli podmínky účasti.",
      }),
    )
    renderForm(TERMS, "")
    await fillValid()

    await send()

    expect(await screen.findByText(/Akce má nově podmínky účasti/)).toBeVisible()
    expectContactKept()
  })

  it("never brings the confirmation back from the draft", async () => {
    const view = renderForm(TERMS, CONDITIONS)
    await fillValid()
    await user.click(screen.getByRole("checkbox", CHECKBOX))
    view.unmount()

    renderForm(TERMS, CONDITIONS)
    await goToStep("Souhrn a odeslání")

    expect(screen.getByRole("checkbox", CHECKBOX)).not.toBeChecked()
  })
})

describe("draft for the browser tab (F55)", () => {
  it("brings back the typed values after leaving the form, and forgets them once saved", async () => {
    const first = renderAndLeave()
    await user.click(screen.getByLabelText(/1\. turnus/))
    await fillContact()
    first.unmount()

    renderForm()
    expect(screen.getByLabelText(/1\. turnus/)).toBeChecked()
    await goToStep("Účastník a kontakt")
    expect(screen.getByLabelText(/^Jméno/)).toHaveValue("Jana")
    expect(screen.getByLabelText(/^E-mail/)).toHaveValue("jana@example.com")

    post.mockReturnValue(respondWith(RESULT))
    await send()
    expect(await screen.findByText("Přihláška je uložená")).toBeInTheDocument()
    expect(window.sessionStorage.getItem("akcio:registration-draft:abcdefghijkl")).toBeNull()
  })

  it("keeps no draft of a profile prefill until the participant edits the form (S4-08)", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PublicRegistration
          publicId="abcdefghijkl"
          terms={TERMS}
          conditions=""
          contact={{
            firstName: "Jana",
            lastName: "Nováková",
            email: "jana@example.com",
            phone: "777 123 456",
          }}
        />
      </QueryClientProvider>,
    )
    expect(window.sessionStorage.getItem("akcio:registration-draft:abcdefghijkl")).toBeNull()

    await user.click(screen.getByLabelText(/1\. turnus/))

    expect(window.sessionStorage.getItem("akcio:registration-draft:abcdefghijkl")).toContain(
      "Nováková",
    )
    await goToStep("Účastník a kontakt")
    expect(screen.getByLabelText(/^Jméno/)).toHaveValue("Jana")
  })
})

function renderAndLeave() {
  const queryClient = new QueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <PublicRegistration
        publicId="abcdefghijkl"
        terms={TERMS}
        conditions=""
      />
    </QueryClientProvider>,
  )
}
