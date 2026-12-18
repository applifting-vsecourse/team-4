import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { TermCapacitySummary } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluation/TermCapacitySummary"

const WITHOUT_ROOMS = {
  confirmed: 0,
  pending: 0,
  waitlisted: 0,
  hasRooms: false,
  baseBeds: 0,
  extraBeds: 0,
}

describe("TermCapacitySummary", () => {
  it("shows one compact summary and keeps an untracked capacity explicit", () => {
    render(
      <TermCapacitySummary
        term={WITHOUT_ROOMS}
        proposalIsCurrent={false}
      />,
    )

    const untracked = screen.getByText("není evidovaná")

    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByText("Potvrzení")).toBeInTheDocument()
    expect(screen.getByText("Čekají")).toBeInTheDocument()
    expect(screen.getByText("Náhradníci")).toBeInTheDocument()
    expect(screen.getByText("Kapacita")).toBeInTheDocument()
    expect(untracked).toBeInTheDocument()
  })
})
