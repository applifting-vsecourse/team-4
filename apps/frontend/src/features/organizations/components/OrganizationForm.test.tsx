import { useState } from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import {
  OrganizationForm,
  type OrganizationNameError,
} from "@/features/organizations/components/OrganizationForm"

describe("OrganizationForm", () => {
  it("requires a name", async () => {
    const onSubmit = vi.fn()
    render(
      <OrganizationForm
        isLoading={false}
        onSubmit={onSubmit}
      />,
    )
    await userEvent.click(screen.getByRole("button", { name: "Založit organizaci" }))
    expect(await screen.findByText("Zadejte název organizace.")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("trims the name before submitting", async () => {
    const onSubmit = vi.fn()
    render(
      <OrganizationForm
        isLoading={false}
        onSubmit={onSubmit}
      />,
    )
    await userEvent.type(screen.getByLabelText("Název organizace"), "  Tábor ")
    await userEvent.click(screen.getByRole("button", { name: "Založit organizaci" }))
    expect(onSubmit).toHaveBeenCalledWith({ name: "Tábor" }, expect.anything())
  })

  it("shows a server-side name error at the field and keeps the input", () => {
    render(
      <OrganizationForm
        isLoading={false}
        nameError={{ message: "Organizace s tímto názvem už existuje." }}
        onSubmit={vi.fn()}
      />,
    )
    expect(screen.getByText("Organizace s tímto názvem už existuje.")).toBeInTheDocument()
    expect(screen.getByLabelText("Název organizace")).toHaveAttribute("aria-invalid", "true")
  })

  it("moves the focus to a name the server refused and keeps the input", async () => {
    render(<RefusingPage />)
    await userEvent.type(nameField(), "Tábor")
    await create()

    expect(await screen.findByText(TAKEN)).toBeInTheDocument()
    expect(nameField()).toHaveFocus()
    expect(nameField()).toHaveValue("Tábor")
  })

  it("shows a repeated refusal again", async () => {
    render(<RefusingPage />)
    await userEvent.type(nameField(), "Tábor")
    await create()
    await screen.findByText(TAKEN)
    await create()

    expect(await screen.findByText(TAKEN)).toBeInTheDocument()
    expect(nameField()).toHaveFocus()
  })

  it("clears the refusal when a corrected name is accepted", async () => {
    render(<RefusingPage />)
    await userEvent.type(nameField(), "Tábor")
    await create()
    await screen.findByText(TAKEN)
    await userEvent.type(nameField(), " Podlesí")
    await create()

    expect(screen.queryByText(TAKEN)).not.toBeInTheDocument()
    expect(nameField()).toHaveAttribute("aria-invalid", "false")
    expect(nameField()).toHaveValue("Tábor Podlesí")
  })
})

const TAKEN = "Organizace s tímto názvem už existuje."

const nameField = () => screen.getByLabelText("Název organizace")
const create = () => userEvent.click(screen.getByRole("button", { name: "Založit organizaci" }))

// Like the page: the refusal is dropped before each attempt and a new one is set
// at once, as a server that answers immediately would.
function RefusingPage() {
  const [nameError, setNameError] = useState<OrganizationNameError | null>(null)
  return (
    <OrganizationForm
      isLoading={false}
      nameError={nameError}
      onSubmit={({ name }) => {
        setNameError(null)
        if (name === "Tábor") setNameError({ message: TAKEN })
      }}
    />
  )
}
