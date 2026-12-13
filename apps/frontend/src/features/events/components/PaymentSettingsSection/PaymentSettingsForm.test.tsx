import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import {
  EMPTY_PAYMENT_SETTINGS,
  PaymentSettingsForm,
  toFormValues,
  type PaymentFieldError,
  type PaymentSettingsFormValues,
} from "@/features/events/components/PaymentSettingsSection/PaymentSettingsForm"

const SAVED: PaymentSettingsFormValues = {
  bankAccountPrefix: "19",
  bankAccountNumber: "2000145399",
  bankCode: "0800",
  paymentReminderDays: "14",
}

function renderForm(initialValues: PaymentSettingsFormValues) {
  const onSubmit = vi.fn()
  const element = (fieldError?: PaymentFieldError) => (
    <PaymentSettingsForm
      initialValues={initialValues}
      isLoading={false}
      fieldError={fieldError}
      onSubmit={onSubmit}
    />
  )
  const view = render(element())
  // A refusal arrives after a save, never with the first render.
  return { onSubmit, refuse: (fieldError: PaymentFieldError) => view.rerender(element(fieldError)) }
}

const save = () =>
  userEvent.click(screen.getByRole("button", { name: "Uložit platební nastavení" }))

describe("PaymentSettingsForm", () => {
  it("requires the account number, bank code and reminder days", async () => {
    const { onSubmit } = renderForm(EMPTY_PAYMENT_SETTINGS)
    expect(screen.getByRole("button", { name: "Uložit platební nastavení" })).toBeDisabled()
    await userEvent.type(screen.getByLabelText("Předčíslí (nepovinné)"), "19")
    await save()
    expect(await screen.findByText("Vyplňte číslo účtu.")).toBeInTheDocument()
    expect(screen.getByText("Vyplňte kód banky.")).toBeInTheDocument()
    expect(screen.getByText("Vyplňte počet dní do připomenutí platby.")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  // Saved settings can only be saved after a change, so each case edits a field.
  const changeDays = async (days: string) => {
    const field = screen.getByLabelText(/Počet dní do připomenutí platby/)
    await userEvent.clear(field)
    await userEvent.type(field, days)
  }

  it.each(["0", "1.5", "-3", "abc", "2147483648"])("rejects %s reminder days", async (days) => {
    const { onSubmit } = renderForm(SAVED)
    await changeDays(days)
    await save()
    expect(
      await screen.findByText(/připomenutí platby/i, { selector: '[data-slot="form-message"]' }),
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("submits the changed values as numbers and strings", async () => {
    const { onSubmit } = renderForm(SAVED)
    await changeDays("30")
    await save()
    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        bankAccountPrefix: "19",
        bankAccountNumber: "2000145399",
        bankCode: "0800",
        paymentReminderDays: 30,
      }),
    )
  })

  it("accepts a reminder period of more than a year", async () => {
    const { onSubmit } = renderForm(SAVED)
    await changeDays("366")
    await save()
    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ paymentReminderDays: 366 })),
    )
  })

  it("sends a cleared prefix as none", async () => {
    const { onSubmit } = renderForm(SAVED)
    await userEvent.clear(screen.getByLabelText("Předčíslí (nepovinné)"))
    await save()
    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ bankAccountPrefix: null })),
    )
  })

  it("shows a server rejection at its field and keeps the input", async () => {
    const refuse = renderForm(SAVED).refuse
    refuse({
      field: "bankAccountNumber",
      message: "Číslo účtu není platné, zkontrolujte ho.",
    })
    expect(await screen.findByText("Číslo účtu není platné, zkontrolujte ho.")).toBeInTheDocument()
    expect(screen.getByLabelText("Číslo účtu")).toHaveValue("2000145399")
  })

  it("removes the rejection once the field is corrected and sent", async () => {
    const { onSubmit, refuse } = renderForm(SAVED)
    refuse({ field: "bankCode", message: "Banka neexistuje." })
    expect(await screen.findByText("Banka neexistuje.")).toBeInTheDocument()
    const code = screen.getByLabelText("Kód banky")
    await userEvent.clear(code)
    await userEvent.type(code, "0100")
    await save()
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(screen.queryByText("Banka neexistuje.")).not.toBeInTheDocument()
  })

  describe("saved settings", () => {
    const renderWith = (initialValues: PaymentSettingsFormValues) => {
      const element = (values: PaymentSettingsFormValues) => (
        <PaymentSettingsForm
          initialValues={values}
          isLoading={false}
          onSubmit={vi.fn()}
        />
      )
      const view = render(element(initialValues))
      return (values: PaymentSettingsFormValues) => view.rerender(element(values))
    }

    it("keeps what is typed when a refetch returns the same content", async () => {
      const refetch = renderWith(SAVED)
      await userEvent.type(screen.getByLabelText(/Počet dní do připomenutí platby/), "0")
      refetch({ ...SAVED })
      expect(screen.getByLabelText(/Počet dní do připomenutí platby/)).toHaveValue("140")
    })

    it("shows changed saved settings", async () => {
      const refetch = renderWith(SAVED)
      await userEvent.type(screen.getByLabelText(/Počet dní do připomenutí platby/), "0")
      refetch({ ...SAVED, paymentReminderDays: "21" })
      await vi.waitFor(() =>
        expect(screen.getByLabelText(/Počet dní do připomenutí platby/)).toHaveValue("21"),
      )
      expect(screen.getByRole("button", { name: "Uložit platební nastavení" })).toBeDisabled()
    })
  })

  it("fills the form from saved settings", () => {
    expect(
      toFormValues({
        bankAccountPrefix: null,
        bankAccountNumber: "123457",
        bankCode: "0100",
        paymentReminderDays: 7,
      }),
    ).toEqual({
      bankAccountPrefix: "",
      bankAccountNumber: "123457",
      bankCode: "0100",
      paymentReminderDays: "7",
    })
  })
  describe("save button", () => {
    const saveButton = () => screen.getByRole("button", { name: "Uložit platební nastavení" })

    it("waits for a change before the first setup", async () => {
      renderForm(EMPTY_PAYMENT_SETTINGS)
      expect(saveButton()).toBeDisabled()
      await userEvent.type(screen.getByLabelText("Předčíslí (nepovinné)"), "19")
      expect(saveButton()).toBeEnabled()
    })

    it("is disabled for saved settings until a value changes", async () => {
      renderForm(SAVED)
      expect(saveButton()).toBeDisabled()
      await userEvent.type(screen.getByLabelText(/Počet dní do připomenutí platby/), "0")
      expect(saveButton()).toBeEnabled()
    })

    it("is disabled again when the original values are restored", async () => {
      renderForm(SAVED)
      const days = screen.getByLabelText(/Počet dní do připomenutí platby/)
      await userEvent.clear(days)
      await userEvent.type(days, "30")
      expect(saveButton()).toBeEnabled()
      await userEvent.clear(days)
      await userEvent.type(days, "14")
      expect(saveButton()).toBeDisabled()
    })
  })
})
