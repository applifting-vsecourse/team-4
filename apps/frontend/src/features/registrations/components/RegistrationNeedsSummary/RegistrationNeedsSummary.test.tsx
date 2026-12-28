import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { NO_NEEDS, type RegistrationNeeds } from "@/features/registrations/api/registrationSchemas"
import { RegistrationNeedsSummary } from "@/features/registrations/components/RegistrationNeedsSummary/RegistrationNeedsSummary"

const renderNeeds = (needs: Partial<RegistrationNeeds>) =>
  render(<RegistrationNeedsSummary values={{ ...NO_NEEDS, ...needs }} />)

const diet = () => screen.getByText("Strava", { selector: "dt" }).nextElementSibling as HTMLElement

describe("RegistrationNeedsSummary diet", () => {
  it("lists the diets as one line of plain text, the note below (S5-T08)", () => {
    renderNeeds({ diet: ["vegetarian", "lactose_free"], dietNote: "Bez ořechů." })

    expect(screen.getByText("Vegetariánská, Bezlaktózová").tagName).toBe("P")
    expect(screen.getByText("Bez ořechů.").tagName).toBe("P")
    expect(diet().querySelector('[data-slot="badge"]')).toBeNull()
  })

  it("shows „Bez omezení“ as plain text", () => {
    renderNeeds({ hasNoDietRestriction: true, dietNote: "Nejí houby." })

    expect(screen.getByText("Bez omezení").tagName).toBe("P")
    expect(screen.getByText("Nejí houby.")).toBeInTheDocument()
    expect(diet().querySelector('[data-slot="badge"]')).toBeNull()
  })

  it("shows only the note when no diet is chosen, without a leading comma", () => {
    renderNeeds({ dietNote: "Nejí houby." })

    expect(diet()).toHaveTextContent(/^Nejí houby\.$/)
  })
})
