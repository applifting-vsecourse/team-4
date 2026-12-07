import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { PaymentQrCard } from "@/features/registrations/components/PaymentQrCard"

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}))

const LINK = "https://akc.io/platba/example-token"

beforeEach(() => {
  toastSuccess.mockReset()
  toastError.mockReset()
})

describe("PaymentQrCard", () => {
  it("confirms a copied web payment link after the clipboard write succeeds", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    render(
      <PaymentQrCard
        link={LINK}
        presentation="payment-card"
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: "Zkopírovat odkaz" }))

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(LINK))
    expect(toastSuccess).toHaveBeenCalledWith("Odkaz na platební stránku byl zkopírován.")
    expect(toastError).not.toHaveBeenCalled()
  })

  it("reports when the web payment link cannot be copied", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("clipboard denied"))
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    render(
      <PaymentQrCard
        link={LINK}
        presentation="payment-card"
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: "Zkopírovat odkaz" }))

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(LINK))
    expect(toastError).toHaveBeenCalledWith("Odkaz se nepodařilo zkopírovat.")
    expect(toastSuccess).not.toHaveBeenCalled()
  })
})
