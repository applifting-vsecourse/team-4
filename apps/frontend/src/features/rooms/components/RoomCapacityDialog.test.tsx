import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { RoomCapacityDialog } from "@/features/rooms/components/RoomCapacityDialog"
import type { RoomTermSetting } from "@/features/rooms/components/RoomCapacityForm"

const term = (id: string, patch: Partial<RoomTermSetting> = {}): RoomTermSetting => ({
  termId: id,
  termLabel: `Turnus ${id}`,
  dates: "4.–17. 7. 2027",
  isAvailable: true,
  beds: "4",
  extraBeds: "0",
  ...patch,
})

function renderDialog(
  options: { label?: string; terms?: RoomTermSetting[]; labelError?: string } = {},
) {
  const onSubmit = vi.fn()
  render(
    <RoomCapacityDialog
      isOpen
      label={options.label ?? "Chatka"}
      terms={options.terms ?? [term("1"), term("2")]}
      labelError={options.labelError}
      onSubmit={onSubmit}
    />,
  )
  return { onSubmit }
}

const bedsOf = (label: string, index: number) => screen.getAllByLabelText(label)[index]!

const save = () => userEvent.click(screen.getByRole("button", { name: "Uložit" }))

describe("RoomCapacityDialog", () => {
  it("focuses the first wrong field of a repeated term and keeps the other values", async () => {
    renderDialog({ terms: [term("1"), term("2", { extraBeds: "x" })] })
    await userEvent.clear(bedsOf("Základní lůžka", 1))
    await userEvent.type(bedsOf("Základní lůžka", 1), "7")
    await save()
    expect(await screen.findAllByText("Zadejte nezáporné celé číslo.")).toHaveLength(1)
    expect(bedsOf("Přistýlky", 1)).toHaveFocus()
    expect(bedsOf("Základní lůžka", 1)).toHaveValue("7")
    expect(screen.getByLabelText("Označení")).toHaveValue("Chatka")
  })

  it("focuses the label before the terms", async () => {
    renderDialog({ label: "", terms: [term("1", { beds: "" })] })
    await save()
    expect(await screen.findByText("Vyplňte označení.")).toBeInTheDocument()
    expect(screen.getByLabelText("Označení")).toHaveFocus()
  })

  it("saves a switched-off term with anything typed in it", async () => {
    const { onSubmit } = renderDialog({
      terms: [term("1"), term("2", { isAvailable: false, beds: "x", extraBeds: "-3" })],
    })
    await save()
    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        label: "Chatka",
        terms: [
          { termId: "1", isAvailable: true, baseBeds: 4, extraBeds: 0 },
          { termId: "2", isAvailable: false, baseBeds: 0, extraBeds: 0 },
        ],
      }),
    )
    expect(screen.queryByText("Zadejte nezáporné celé číslo.")).not.toBeInTheDocument()
  })

  it("sends again after the correction", async () => {
    const { onSubmit } = renderDialog({ terms: [term("1", { beds: "" })] })
    await save()
    expect(await screen.findByText("Zadejte nezáporné celé číslo.")).toBeInTheDocument()
    expect(screen.getByLabelText("Základní lůžka")).toHaveFocus()
    await userEvent.type(screen.getByLabelText("Základní lůžka"), "6")
    await save()
    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        label: "Chatka",
        terms: [{ termId: "1", isAvailable: true, baseBeds: 6, extraBeds: 0 }],
      }),
    )
  })

  it("fills the default beds into terms typed separately", async () => {
    renderDialog({ label: "", terms: [term("1", { beds: "" }), term("2", { beds: "" })] })
    await userEvent.type(screen.getByLabelText("Výchozí základní lůžka"), "5")
    expect(
      screen.getAllByLabelText("Základní lůžka").map((input) => (input as HTMLInputElement).value),
    ).toEqual(["5", "5"])
    await userEvent.type(bedsOf("Základní lůžka", 0), "{backspace}8")
    await userEvent.type(screen.getByLabelText("Výchozí základní lůžka"), "9")
    expect(
      screen.getAllByLabelText("Základní lůžka").map((input) => (input as HTMLInputElement).value),
    ).toEqual(["8", "9"])
  })

  it("shows a refused label, keeps the values and clears it by the correction", async () => {
    const { onSubmit } = renderDialog({ labelError: "Označení už existuje." })
    expect(await screen.findByText("Označení už existuje.")).toBeInTheDocument()
    expect(bedsOf("Základní lůžka", 0)).toHaveValue("4")
    await userEvent.type(screen.getByLabelText("Označení"), " 2")
    await save()
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(screen.queryByText("Označení už existuje.")).not.toBeInTheDocument()
  })

  it("clears a refusal that arrives after a send as soon as the label is edited", async () => {
    const onSubmit = vi.fn()
    const element = (labelError?: string) => (
      <RoomCapacityDialog
        isOpen
        label="Chatka"
        terms={[term("1")]}
        labelError={labelError}
        onSubmit={onSubmit}
      />
    )
    const view = render(element())
    await save()
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled())
    view.rerender(element("Označení už existuje."))
    expect(await screen.findByText("Označení už existuje.")).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText("Označení"), "2")
    await vi.waitFor(() =>
      expect(screen.queryByText("Označení už existuje.")).not.toBeInTheDocument(),
    )
  })

  it("clears a refused label on edit even before the form was sent", async () => {
    renderDialog({ labelError: "Označení už existuje." })
    expect(await screen.findByText("Označení už existuje.")).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText("Označení"), "2")
    expect(screen.queryByText("Označení už existuje.")).not.toBeInTheDocument()
  })
})
