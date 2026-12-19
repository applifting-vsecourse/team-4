import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

import {
  TermForm,
  type TermFieldError,
  type TermFormValues,
} from "@/features/events/components/TermDialog/TermForm"

const EMPTY: TermFormValues = { label: "", startDate: "", endDate: "", price: "" }
const JULY: TermFormValues = {
  label: "1. turnus",
  startDate: "2027-07-01",
  endDate: "2027-07-07",
  price: "7900",
}

const OVERLAP: TermFieldError = {
  field: "startDate",
  message: "Překrývá se s termínem „1. turnus“.",
}

function renderForm(initialValues: TermFormValues, options: { fieldError?: TermFieldError } = {}) {
  const onSubmit = vi.fn()
  const ui = (fieldError?: TermFieldError | null) => (
    <Dialog open>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Nový termín</DialogTitle>
        <TermForm
          initialValues={initialValues}
          isLoading={false}
          fieldError={fieldError}
          onSubmit={onSubmit}
        />
      </DialogContent>
    </Dialog>
  )
  const { rerender } = render(ui(options.fieldError))
  // The dialog passes the server's refusal after a failed save.
  const answer = (fieldError: TermFieldError) => rerender(ui(fieldError))
  return { onSubmit, answer }
}

const save = () => userEvent.click(screen.getByRole("button", { name: "Uložit termín" }))

describe("TermForm", () => {
  it("requires a label, both dates and a price", async () => {
    const { onSubmit } = renderForm(EMPTY)
    expect(screen.getByRole("button", { name: "Uložit termín" })).toBeDisabled()
    await userEvent.type(screen.getByLabelText("Označení"), " ")
    await save()
    expect(await screen.findByText("Vyplňte označení.")).toBeInTheDocument()
    expect(screen.getByText("Vyberte datum začátku.")).toBeInTheDocument()
    expect(screen.getByText("Vyberte datum konce.")).toBeInTheDocument()
    expect(screen.getByText("Zadejte cenu.")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("rejects an end before the start", async () => {
    const { onSubmit } = renderForm({ ...JULY, startDate: "2027-07-07", endDate: "2027-07-06" })
    await userEvent.type(screen.getByLabelText("Označení"), " ")
    await save()
    expect(await screen.findByText("Konec nesmí být před začátkem.")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("accepts 366 days and rejects 367", async () => {
    const leap = { ...JULY, startDate: "2028-01-01", endDate: "2028-12-31" }
    const accepted = renderForm(leap)
    await userEvent.type(screen.getByLabelText("Označení"), " ")
    await save()
    await waitFor(() => expect(accepted.onSubmit).toHaveBeenCalled())
    cleanup()

    const { onSubmit } = renderForm({ ...leap, endDate: "2029-01-01" })
    await userEvent.type(screen.getByLabelText("Označení"), " ")
    await save()
    expect(await screen.findByText("Termín může trvat nejvýše 366 dní.")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("accepts a free one-day term", async () => {
    const { onSubmit } = renderForm({
      label: " Výlet ",
      startDate: "2027-07-08",
      endDate: "2027-07-08",
      price: "0",
    })
    await userEvent.type(screen.getByLabelText("Označení"), " ")
    await save()
    expect(onSubmit).toHaveBeenCalledWith({
      label: "Výlet",
      startDate: "2027-07-08",
      endDate: "2027-07-08",
      priceMinor: 0,
    })
  })

  it("sends the price in haléře", async () => {
    const { onSubmit } = renderForm(JULY)
    const price = screen.getByLabelText("Cena (Kč)")
    await userEvent.clear(price)
    await userEvent.type(price, "7 900,50")
    await save()
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ priceMinor: 790050 }))
  })

  it.each([
    ["-500", "Cena nesmí být záporná."],
    ["10,001", "Cena může mít nejvýše dvě desetinná místa."],
  ])("rejects the price %j", async (input, message) => {
    const { onSubmit } = renderForm({ ...JULY, price: input })
    await userEvent.type(screen.getByLabelText("Označení"), " ")
    await save()
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("shows a server-side overlap at the start date and keeps the values", () => {
    renderForm(JULY, { fieldError: OVERLAP })
    expect(screen.getByText("Překrývá se s termínem „1. turnus“.")).toBeInTheDocument()
    expect(screen.getByLabelText("Začátek")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByLabelText("Začátek")).toHaveTextContent("1. 7. 2027")
    expect(screen.getByLabelText("Označení")).toHaveValue("1. turnus")
  })

  it("moves the focus to a date the server refused and clears it on the next valid save", async () => {
    const { onSubmit, answer } = renderForm(JULY)
    const label = screen.getByLabelText("Označení")
    await userEvent.type(label, " A")
    await save()
    answer(OVERLAP)

    expect(await screen.findByText(OVERLAP.message)).toBeInTheDocument()
    expect(screen.getByLabelText("Začátek")).toHaveFocus()
    expect(screen.getByLabelText("Začátek")).toHaveAttribute("aria-invalid", "true")
    expect(label).toHaveValue("1. turnus A")
    expect(screen.getByLabelText("Cena (Kč)")).toHaveValue("7900")

    await userEvent.clear(label)
    await userEvent.type(label, "2. turnus")
    await save()

    // The refusal is still passed in: the form itself clears it when it is sent again.
    expect(onSubmit).toHaveBeenCalledTimes(2)
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ label: "2. turnus" }))
    expect(screen.queryByText(OVERLAP.message)).not.toBeInTheDocument()
    expect(screen.getByLabelText("Začátek")).toHaveAttribute("aria-invalid", "false")
  })
})
