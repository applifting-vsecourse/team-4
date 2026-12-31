import { describe, expect, it } from "vitest"

import { HTTPError } from "@/lib/api-client"

import { EVENT_TRANSPORT } from "@/features/transport/fixtures/transport"
import {
  boardedOf,
  boardingFailure,
  formatBoarded,
  withBoarding,
} from "@/features/transport/lib/boarding"

const [turnus1, turnus2] = EVENT_TRANSPORT.terms
const tomas = turnus1!.there.travellers[2]!.registrationId

describe("boardedOf", () => {
  it("counts who boarded out of the people on the list", () => {
    expect(boardedOf(turnus1!.there)).toEqual({ boarded: 1, travellers: 3 })
    expect(formatBoarded(turnus1!.there)).toBe("1/3")
  })

  it("is 0/0 for a journey without travellers", () => {
    expect(formatBoarded(turnus2!.there)).toBe("0/0")
  })
})

describe("withBoarding", () => {
  const journey = {
    termId: turnus1!.id,
    direction: "there" as const,
    date: turnus1!.there.date,
    registrationId: tomas,
  }

  it("marks only the traveller on that journey", () => {
    const [term] = withBoarding(EVENT_TRANSPORT, journey, true).terms
    expect(formatBoarded(term!.there)).toBe("2/3")
    expect(term!.back).toBe(turnus1!.back)
  })

  it("takes a mark back", () => {
    const anna = turnus1!.there.travellers[1]!.registrationId
    const [term] = withBoarding(EVENT_TRANSPORT, { ...journey, registrationId: anna }, false).terms
    expect(formatBoarded(term!.there)).toBe("0/3")
  })

  it("leaves a journey whose date has moved alone", () => {
    const moved = withBoarding(EVENT_TRANSPORT, { ...journey, date: "2027-07-05" }, true)
    expect(moved.terms[0]).toBe(turnus1)
  })
})

describe("boardingFailure", () => {
  const httpError = (status: number, data: unknown) => {
    const error = new HTTPError(
      new Response(null, { status }),
      new Request("http://localhost/"),
      {} as never,
    )
    error.data = data
    return error
  }

  it("names someone who left the list", () => {
    expect(
      boardingFailure(
        httpError(409, {
          code: "transport_traveller_not_on_trip",
          message: "Nástup se neuložil: cestující už v seznamu této jízdy není.",
        }),
      ),
    ).toBe("Nástup se neuložil: cestující už v seznamu této jízdy není.")
  })

  it("says that Premium has ended instead of asking to try again", () => {
    expect(
      boardingFailure(
        httpError(403, { code: "premium_required", message: "Tato funkce vyžaduje Premium." }),
      ),
    ).toBe("Tato funkce vyžaduje Premium.")
  })

  it("asks to try again otherwise", () => {
    expect(boardingFailure(httpError(500, { message: "Internal server error" }))).toBe(
      "Nástup se nepodařilo uložit. Zkuste to znovu.",
    )
  })
})
