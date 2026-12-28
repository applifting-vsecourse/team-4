import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { NO_NEEDS } from "@/features/registrations/api/registrationSchemas"
import { RegistrationNeedsFields } from "@/features/registrations/components/RegistrationNeedsFields/RegistrationNeedsFields"

const setup = (defaultValue = NO_NEEDS) => {
  const onChange = vi.fn()
  render(
    <RegistrationNeedsFields
      defaultValue={defaultValue}
      onChange={onChange}
      hasAdjacentTerms={false}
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

    await user.click(screen.getByRole("button", { name: "Zrušit výběr" }))
    expect(screen.getByRole("checkbox", { name: "Vegetariánská" })).not.toBeChecked()
    expect(screen.queryByRole("button", { name: "Zrušit výběr" })).not.toBeInTheDocument()
    expect(onChange).toHaveBeenLastCalledWith(NO_NEEDS)
  })

  it("keeps both optional transport notes available and saves their values (S5-03)", async () => {
    const { user, onChange } = setup()

    expect(screen.getByLabelText("Poznámka k dopravě tam")).toHaveAttribute(
      "placeholder",
      "Např. přistoupím v Brně",
    )
    expect(screen.getByLabelText("Poznámka k dopravě zpět")).toHaveAttribute(
      "placeholder",
      "Např. vyzvedne mě rodič",
    )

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
    expect(screen.getByLabelText("Poznámka k dopravě tam")).toBeVisible()
    expect(screen.getByLabelText("Poznámka k dopravě zpět")).toBeVisible()
    await user.type(screen.getByLabelText("Poznámka k dopravě tam"), "Přistoupím v Brně")
    await user.type(screen.getByLabelText("Poznámka k dopravě zpět"), "Vyzvedne mě táta")

    expect(onChange).toHaveBeenLastCalledWith({
      ...NO_NEEDS,
      transportThere: "shared",
      transportThereNote: "Přistoupím v Brně",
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

    await user.type(screen.getByLabelText("Poznámka ke stravě"), "Bez ořechů")
    await user.type(screen.getByLabelText("Zdravotní omezení"), "Astma")

    expect(onChange).toHaveBeenLastCalledWith({
      ...NO_NEEDS,
      dietNote: "Bez ořechů",
      health: "Astma",
    })
  })

  it("offers a continuous-stay explanation only when selected terms are adjacent", () => {
    const renderFields = (hasAdjacentTerms: boolean) =>
      render(
        <RegistrationNeedsFields
          defaultValue={NO_NEEDS}
          hasAdjacentTerms={hasAdjacentTerms}
        />,
      )

    const { unmount } = renderFields(false)
    expect(
      screen.queryByText("Navazující termíny jsou jeden pobyt, mezi nimi se necestuje."),
    ).not.toBeInTheDocument()
    unmount()
    renderFields(true)
    expect(
      screen.getByText("Navazující termíny jsou jeden pobyt, mezi nimi se necestuje."),
    ).toBeVisible()
    expect(screen.queryByText("Jednou za přihlášku.")).not.toBeInTheDocument()
  })
})
