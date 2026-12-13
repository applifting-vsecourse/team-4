import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { TooltipProvider } from "@/components/ui/tooltip"

import { eventKeys } from "@/features/events/api/eventQueryOptions"
import { type EventDetail } from "@/features/events/api/eventSchemas"
import { PresentationSection } from "@/features/events/components/PresentationSection/PresentationSection"

const { put, post, get, remove, FakeHTTPError } = vi.hoisted(() => {
  class FakeHTTPError extends Error {
    constructor(
      public response: { status: number },
      public data: unknown,
    ) {
      super("HTTP error")
    }
  }
  return { put: vi.fn(), post: vi.fn(), get: vi.fn(), remove: vi.fn(), FakeHTTPError }
})

vi.mock("@/lib/api-client", () => ({
  api: {
    put: (...args: unknown[]) => put(...args) as unknown,
    post: (...args: unknown[]) => post(...args) as unknown,
    get: (...args: unknown[]) => get(...args) as unknown,
    delete: (...args: unknown[]) => remove(...args) as unknown,
  },
  HTTPError: FakeHTTPError,
}))

const ORGANIZATION_ID = "0190c0de-0000-7000-8000-000000000001"
const EVENT_ID = "0190c0de-0000-7000-8000-000000000002"

const EVENT: EventDetail = {
  id: EVENT_ID,
  name: "Tábor",
  description: "Týden v lesích.",
  location: "Podlesí",
  status: "draft",
  isLocked: false,
  terms: [],
  paymentSettings: null,
  changeApprovalDays: null,
  publicId: "abcdefghijkl",
  isPublished: false,
  conditions: "",
  contact: null,
  photos: [],
  openingBlockers: [],
}

function Page() {
  const { data } = useQuery<EventDetail>({
    queryKey: eventKeys.detail(ORGANIZATION_ID, EVENT_ID),
    queryFn: () => Promise.reject(new Error("not refetched in this test")),
    staleTime: Infinity,
  })
  return data ? (
    <PresentationSection
      organizationId={ORGANIZATION_ID}
      event={data}
    />
  ) : null
}

function renderPage(event: EventDetail) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(eventKeys.detail(ORGANIZATION_ID, EVENT_ID), event)
  render(
    <TooltipProvider>
      <QueryClientProvider client={queryClient}>
        <Page />
      </QueryClientProvider>
    </TooltipProvider>,
  )
}

const user = userEvent.setup()
const save = () => screen.getByRole("button", { name: "Uložit" })

describe("PresentationSection", () => {
  beforeEach(() => {
    put.mockReset()
    post.mockReset()
    get.mockReset()
    remove.mockReset()
  })

  it("saves conditions and the public contact and shows what the server saved", async () => {
    put.mockReturnValue({
      json: () =>
        Promise.resolve({
          ...EVENT,
          conditions: "Věk 11 až 15 let.",
          contact: { name: "Jana", email: "jana@example.test", phone: "+420604123456" },
        }),
    })
    renderPage(EVENT)

    await user.type(screen.getByLabelText("Podmínky účasti"), "Věk 11 až 15 let.")
    await user.type(screen.getByLabelText("Jméno nebo název"), "Jana")
    await user.type(screen.getByLabelText("E-mail"), "jana@example.test")
    await user.type(screen.getByLabelText("Telefon"), "+420 604 123 456")
    await user.click(save())

    expect(put).toHaveBeenCalledWith(expect.stringContaining(`/events/${EVENT_ID}/presentation`), {
      json: {
        description: "Týden v lesích.",
        conditions: "Věk 11 až 15 let.",
        contactName: "Jana",
        contactEmail: "jana@example.test",
        contactPhone: "+420 604 123 456",
      },
    })
    expect(await screen.findByLabelText("Telefon")).toHaveValue("+420604123456")
  })

  it("allows the public contact fields to be saved independently", async () => {
    put.mockReturnValue({
      json: () =>
        Promise.resolve({
          ...EVENT,
          contact: { name: null, email: null, phone: "+420604123456" },
        }),
    })
    renderPage(EVENT)

    expect(screen.getByRole("textbox", { name: "Popis akce" })).toHaveAttribute(
      "aria-required",
      "true",
    )
    expect(screen.getByLabelText("Podmínky účasti")).toHaveAttribute("aria-required", "false")
    const name = screen.getByLabelText("Jméno nebo název")
    const email = screen.getByLabelText("E-mail")
    const phone = screen.getByLabelText("Telefon")
    expect(name).toHaveAttribute("aria-required", "false")
    expect(email).toHaveAttribute("aria-required", "false")
    expect(phone).toHaveAttribute("aria-required", "false")

    await user.type(phone, "+420 604 123 456")
    expect(name).toHaveAttribute("aria-required", "false")
    expect(email).toHaveAttribute("aria-required", "false")
    expect(phone).toHaveAttribute("aria-required", "false")
    await user.click(save())

    expect(put).toHaveBeenCalledWith(expect.any(String), {
      json: expect.objectContaining({
        contactName: "",
        contactEmail: "",
        contactPhone: "+420 604 123 456",
      }) as unknown,
    })
    expect(await screen.findByLabelText("Telefon")).toHaveValue("+420604123456")
  })

  it("saves a changed description after registration has opened", async () => {
    put.mockReturnValue({
      json: () => Promise.resolve({ ...EVENT, description: "Nový popis", isLocked: true }),
    })
    renderPage({ ...EVENT, isLocked: true })

    await user.clear(screen.getByRole("textbox", { name: "Popis akce" }))
    await user.type(screen.getByRole("textbox", { name: "Popis akce" }), "Nový popis")
    await user.click(save())

    expect(put).toHaveBeenCalledWith(expect.any(String), {
      json: expect.objectContaining({ description: "Nový popis" }) as unknown,
    })
    expect(await screen.findByRole("textbox", { name: "Popis akce" })).toHaveValue("Nový popis")
  })

  it("shows the clean state only until a form value changes", async () => {
    renderPage(EVENT)
    expect(save()).toBeDisabled()
    expect(screen.getByText("Žádné neuložené změny")).toBeVisible()
    await user.type(screen.getByLabelText("Podmínky účasti"), "Plavky")
    expect(save()).toBeEnabled()
    expect(screen.queryByText("Žádné neuložené změny")).not.toBeInTheDocument()
  })

  it("keeps section headings, field descriptions and required semantics connected", () => {
    renderPage(EVENT)

    expect(screen.getByRole("heading", { name: "O akci", level: 3 })).toBeVisible()
    expect(screen.getByRole("heading", { name: "Veřejný kontakt", level: 3 })).toBeVisible()
    const description = screen.getByRole("textbox", { name: "Popis akce" })
    expect(description).toHaveAttribute("aria-required", "true")
    expect(screen.getByText("*", { selector: "span[aria-hidden='true']" })).toBeVisible()
    const contact = screen.getByRole("region", { name: "Veřejný kontakt" })
    expect(
      screen.queryByText("Všechny údaje jsou nepovinné. Vyplněné údaje budou veřejné."),
    ).not.toBeInTheDocument()
    expect(contact.querySelectorAll("[data-variant='secondary']")).toHaveLength(0)

    const conditions = screen.getByLabelText("Podmínky účasti")
    expect(conditions).toHaveAttribute("aria-required", "false")
    const conditionsHelp = screen.getByText("Každou podmínku napište na samostatný řádek.")
    expect(conditions).toHaveAttribute("aria-describedby", conditionsHelp.id)
    expect(
      conditionsHelp.compareDocumentPosition(conditions) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it("shows the description error for invalid edits without claiming there are no changes", async () => {
    renderPage(EVENT)

    await user.clear(screen.getByRole("textbox", { name: "Popis akce" }))
    await user.click(save())

    expect(await screen.findByText("Vyplňte popis.")).toBeVisible()
    expect(save()).toBeEnabled()
    expect(screen.queryByText("Žádné neuložené změny")).not.toBeInTheDocument()
    expect(put).not.toHaveBeenCalled()
  })

  it("hides the clean state while a save is in progress", async () => {
    let finishSave: ((event: EventDetail) => void) | undefined
    put.mockReturnValue({
      json: () => new Promise<EventDetail>((resolve) => (finishSave = resolve)),
    })
    renderPage(EVENT)

    await user.type(screen.getByLabelText("Podmínky účasti"), "Plavky")
    await user.click(save())

    expect(screen.getByRole("button", { name: "Ukládám…" })).toBeDisabled()
    expect(screen.queryByText("Žádné neuložené změny")).not.toBeInTheDocument()
    finishSave?.({ ...EVENT, conditions: "Plavky" })
    expect(await screen.findByText("Žádné neuložené změny")).toBeVisible()
  })

  it("removes a photo by keyboard with an accessible action name", async () => {
    const photoId = "0190c0de-0000-7000-8000-000000000401"
    remove.mockReturnValue({ json: () => Promise.resolve({ ...EVENT, photos: [] }) })
    get.mockReturnValue({ blob: () => Promise.resolve(new Blob(["photo"])) })
    renderPage({ ...EVENT, photos: [{ id: photoId }] })

    const removePhoto = await screen.findByRole("button", {
      name: "Odebrat fotografii 1: Fotka 1 akce Tábor",
    })
    // The unit DOM does not load Tailwind's `hidden` rule for the file input.
    await user.tab()
    await user.tab()
    expect(removePhoto).toHaveFocus()
    await user.keyboard("{Enter}")

    expect(remove).toHaveBeenCalledWith(expect.stringContaining(`/photos/${photoId}`))
    expect(await screen.findByText("Zatím nejsou nahrané žádné fotky.")).toBeVisible()
  })

  it("opens the existing public detail from the published presentation", () => {
    renderPage({ ...EVENT, isPublished: true })

    expect(screen.getByRole("link", { name: "Náhled veřejné stránky" })).toHaveAttribute(
      "href",
      "/e/abcdefghijkl",
    )
    expect(screen.getByRole("link", { name: "Náhled veřejné stránky" })).toHaveAttribute(
      "target",
      "_blank",
    )
  })

  it("keeps the typed values after a failed save", async () => {
    put.mockReturnValue({
      json: () => Promise.reject(new FakeHTTPError({ status: 500 }, {})),
    })
    renderPage(EVENT)

    await user.clear(screen.getByRole("textbox", { name: "Popis akce" }))
    await user.type(screen.getByRole("textbox", { name: "Popis akce" }), "Rozepsaný nový popis")
    await user.click(save())

    expect(
      await screen.findByText("Veřejnou prezentaci se nepodařilo uložit. Zkuste to prosím znovu."),
    ).toBeVisible()
    expect(screen.getByRole("textbox", { name: "Popis akce" })).toHaveValue("Rozepsaný nový popis")
  })

  it("refuses a file that is not a photo before uploading it", async () => {
    renderPage(EVENT)

    await userEvent.upload(
      screen.getByLabelText("Soubor s fotkou"),
      new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" }),
      { applyAccept: false },
    )

    expect(await screen.findByText("Nahrajte fotku ve formátu JPEG, PNG nebo WebP.")).toBeVisible()
    expect(post).not.toHaveBeenCalled()
  })

  it("uploads a photo and offers no more uploads at the limit", async () => {
    const photos = [1, 2, 3, 4].map((n) => ({ id: `0190c0de-0000-7000-8000-00000000040${n}` }))
    post.mockReturnValue({ json: () => Promise.resolve({ ...EVENT, photos }) })
    get.mockReturnValue({ blob: () => Promise.resolve(new Blob(["x"], { type: "image/png" })) })
    renderPage({ ...EVENT, photos: photos.slice(0, 3) })

    await userEvent.upload(
      screen.getByLabelText("Soubor s fotkou"),
      new File(["png"], "les.png", { type: "image/png" }),
    )

    expect(post).toHaveBeenCalledWith(expect.stringContaining(`/events/${EVENT_ID}/photos`), {
      body: expect.any(FormData) as unknown,
    })
    expect(await screen.findAllByRole("button", { name: /^Odebrat fotografii/ })).toHaveLength(4)
    expect(screen.getByRole("button", { name: "Přidat fotku" })).toBeDisabled()
  })
})
