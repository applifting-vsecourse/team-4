import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { NO_NEEDS } from "@/features/registrations/api/registrationSchemas"
import { RegistrationNeedsFields } from "@/features/registrations/components/RegistrationNeedsFields"

const setup = (defaultValue = NO_NEEDS) => {
  const onChange = vi.fn()
  render(
    <RegistrationNeedsFields
      defaultValue={defaultValue}
      onChange={onChange}
    />,
  )
  return { user: userEvent.setup(), onChange }
}

describe("RegistrationNeedsFields", () => {
  it("never holds “Bez omezení” together with a diet choice", async () => {
    const { user, onChange } = setup()

    await user.click(screen.getByRole("checkbox", { name: "Veganská" }))
    await user.click(screen.getByRole("checkbox", { name: "Bezlepková" }))
    await user.click(screen.getByRole("checkbox", { name: "Bez omezení" }))

    expect(screen.getByRole("checkbox", { name: "Veganská" })).not.toBeChecked()
    expect(screen.getByRole("checkbox", { name: "Bezlepková" })).not.toBeChecked()
    expect(onChange).toHaveBeenLastCalledWith({
      ...NO_NEEDS,
      hasNoDietRestriction: true,
      diet: [],
    })

    await user.click(screen.getByRole("checkbox", { name: "Vegetariánská" }))

    expect(screen.getByRole("checkbox", { name: "Bez omezení" })).not.toBeChecked()
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_NEEDS, diet: ["vegetarian"] })
  })

  it("chooses the transport each way and opens a note on request (S5-03)", async () => {
    const { user, onChange } = setup()

    await user.click(
      within(screen.getByRole("radiogroup", { name: "Doprava tam" })).getByRole("radio", {
        name: "Společná doprava",
      }),
    )
    await user.click(
      within(screen.getByRole("radiogroup", { name: "Doprava zpět" })).getByRole("radio", {
        name: "Vlastní doprava",
      }),
    )
    expect(screen.queryByLabelText("Poznámka k dopravě zpět")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Přidat poznámku k dopravě zpět" }))
    await user.type(screen.getByLabelText("Poznámka k dopravě zpět"), "Vyzvedne mě táta")

    expect(onChange).toHaveBeenLastCalledWith({
      ...NO_NEEDS,
      transportThere: "shared",
      transportBack: "own",
      transportBackNote: "Vyzvedne mě táta",
    })
    // A chosen way is changed, never cleared.
    expect(screen.queryByRole("button", { name: "Zrušit výběr" })).not.toBeInTheDocument()
  })

  it("shows a note given before without asking", () => {
    setup({ ...NO_NEEDS, transportThereNote: "Z Pardubic" })
    expect(screen.getByLabelText("Poznámka k dopravě tam")).toHaveValue("Z Pardubic")
  })

  it("keeps the diet text and the health text apart", async () => {
    const { user, onChange } = setup()

    await user.type(screen.getByLabelText("Vlastní text ke stravě"), "Bez ořechů")
    await user.type(screen.getByLabelText("Zdravotní omezení"), "Astma")

    expect(onChange).toHaveBeenLastCalledWith({
      ...NO_NEEDS,
      dietNote: "Bez ořechů",
      health: "Astma",
    })
  })
})
