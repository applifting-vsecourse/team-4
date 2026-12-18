import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ProgrammeItemDialog } from "@/features/programme/components/TermProgrammeSection/ProgrammeItemDialog"
import {
  type ProgrammeItemErrors,
  type ProgrammeItemValues,
} from "@/features/programme/lib/programmeInput"

const EMPTY: ProgrammeItemValues = {
  title: "",
  date: "",
  time: "",
  endTime: "",
  place: "",
  description: "",
}
const TERM = { startDate: "2026-11-06", endDate: "2026-11-08" }

function renderDialog(
  options: { values?: ProgrammeItemValues; errors?: ProgrammeItemErrors } = {},
) {
  const onSubmit = vi.fn()
  render(
    <ProgrammeItemDialog
      isOpen
      termLabel="Turnus 1"
      termRange={TERM}
      values={options.values ?? EMPTY}
      errors={options.errors}
      onSubmit={onSubmit}
    />,
  )
  return { onSubmit }
}

const save = () => userEvent.click(screen.getByRole("button", { name: "Uložit položku" }))

describe("ProgrammeItemDialog", () => {
  it("focuses the first wrong field in the order of the form, the date picker included", async () => {
    renderDialog({ values: { ...EMPTY, title: "Večeře", time: "19:00", endTime: "20:00" } })
    await save()
    expect(await screen.findByText("Vyberte platné datum.")).toBeInTheDocument()
    expect(screen.getByLabelText("Datum")).toHaveFocus()
  })

  it("keeps the other values and sends again after the correction", async () => {
    const { onSubmit } = renderDialog({
      values: { ...EMPTY, date: "2026-11-07", time: "19:00", endTime: "20:00", place: "Louka" },
    })
    await save()
    expect(await screen.findByText("Vyplňte název položky.")).toBeInTheDocument()
    expect(screen.getByLabelText("Název")).toHaveFocus()
    expect(screen.getByLabelText(/Místo/)).toHaveValue("Louka")
    expect(onSubmit).not.toHaveBeenCalled()

    await userEvent.type(screen.getByLabelText("Název"), "Večeře")
    await save()
    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        title: "Večeře",
        startDate: "2026-11-07",
        startTime: "19:00",
        endTime: "20:00",
        place: "Louka",
        description: null,
      }),
    )
  })

  it("shows a server refusal at its field, keeps the values and clears it by the correction", async () => {
    const { onSubmit } = renderDialog({
      values: {
        ...EMPTY,
        title: "Večeře",
        date: "2026-11-07",
        time: "19:00",
        endTime: "20:00",
      },
      errors: { endTime: "Konec musí být po začátku." },
    })
    expect(await screen.findByText("Konec musí být po začátku.")).toBeInTheDocument()
    expect(screen.getByLabelText("Název")).toHaveValue("Večeře")

    await userEvent.type(screen.getByLabelText("Konec"), "{backspace}1")
    await save()
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(screen.queryByText("Konec musí být po začátku.")).not.toBeInTheDocument()
  })

  it("clears a refusal on edit even before the form was sent", async () => {
    renderDialog({
      values: { ...EMPTY, title: "Večeře", date: "2026-11-07", time: "19:00", endTime: "20:00" },
      errors: { endTime: "Konec musí být po začátku." },
    })
    expect(await screen.findByText("Konec musí být po začátku.")).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText("Konec"), "1")
    expect(screen.queryByText("Konec musí být po začátku.")).not.toBeInTheDocument()
  })
})
