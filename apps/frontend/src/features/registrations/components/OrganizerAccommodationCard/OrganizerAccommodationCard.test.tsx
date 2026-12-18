import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { type RegistrationDetail } from "@/features/registrations/api/eventRegistrationSchemas"
import { OrganizerAccommodationCard } from "@/features/registrations/components/OrganizerAccommodationCard/OrganizerAccommodationCard"
import { makeRegistrationDetail } from "@/features/registrations/fixtures/registrations"

function renderCard(registration: RegistrationDetail) {
  render(<OrganizerAccommodationCard registration={registration} />)
}

describe("OrganizerAccommodationCard", () => {
  it("shows no answer as Neuvedeno, decided by hand", () => {
    renderCard(makeRegistrationDetail({ gender: null, requiresManualAccommodation: true }))

    expect(screen.getByText("Neuvedeno")).toBeInTheDocument()
    expect(screen.getByText("Ubytování je potřeba určit ručně")).toBeInTheDocument()
  })

  it("tells Nechci uvést apart from no answer", () => {
    renderCard(makeRegistrationDetail({ gender: "undisclosed", requiresManualAccommodation: true }))

    expect(screen.getByText("Nechci uvést")).toBeInTheDocument()
    expect(screen.queryByText("Neuvedeno")).not.toBeInTheDocument()
    expect(screen.getByText("Ubytování je potřeba určit ručně")).toBeInTheDocument()
  })

  it("asks for nothing by hand for Žena or Muž", () => {
    renderCard(makeRegistrationDetail({ gender: "male", requiresManualAccommodation: false }))

    expect(screen.getByText("Muž")).toBeInTheDocument()
    expect(screen.queryByText("Ubytování je potřeba určit ručně")).not.toBeInTheDocument()
  })

  it("shows the own words of Jiná odpověď", () => {
    renderCard(
      makeRegistrationDetail({
        gender: "other",
        genderOther: "nebinární",
        requiresManualAccommodation: true,
      }),
    )

    expect(screen.getByText("Vlastní odpověď")).toBeInTheDocument()
    expect(screen.getByText("nebinární")).toBeInTheDocument()
  })

  it("offers no inline correction: the answer is changed in Upravit přihlášku (F10-1)", () => {
    renderCard(makeRegistrationDetail({ gender: "male", requiresManualAccommodation: false }))

    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})
