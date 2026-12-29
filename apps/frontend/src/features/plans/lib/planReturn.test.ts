import { describe, expect, it } from "vitest"

import { ROUTES } from "@/app/routes"

import { planReturnSearchSchema, returnSearch, returnTarget } from "@/features/plans/lib/planReturn"

const ORGANIZATION_ID = "0190c0de-0000-7000-8000-000000000201"
const EVENT_ID = "0190c0de-0000-7000-8000-000000000301"

describe("returnTarget", () => {
  it("leads back to the event's section", () => {
    expect(returnTarget(ORGANIZATION_ID, { eventId: EVENT_ID, section: "transport" })).toEqual({
      to: ROUTES.eventTransport,
      params: { organizationId: ORGANIZATION_ID, eventId: EVENT_ID },
      label: "Zpět na Dopravu",
    })
  })

  it("leads back to Automatizace in the event's settings", () => {
    expect(returnTarget(ORGANIZATION_ID, { eventId: EVENT_ID, section: "settings" })).toEqual({
      to: ROUTES.eventSettings,
      params: { organizationId: ORGANIZATION_ID, eventId: EVENT_ID },
      label: "Zpět na Nastavení akce",
      hash: "automation-heading",
    })
  })

  it("leads back to the event without a section", () => {
    expect(returnTarget(ORGANIZATION_ID, { eventId: EVENT_ID })).toMatchObject({
      to: ROUTES.event,
      label: "Zpět na přehled akce",
    })
  })

  it("has no way back without an event", () => {
    expect(returnTarget(ORGANIZATION_ID, { section: "rooms" })).toBeNull()
  })
})

describe("the search params", () => {
  it("drop an unknown section and an invalid event", () => {
    expect(planReturnSearchSchema.parse({ eventId: "x", section: "payments" })).toEqual({})
  })

  it("keep the event and its section, and drop a section without an event", () => {
    expect(returnSearch({ eventId: EVENT_ID, section: "meals" })).toEqual({
      eventId: EVENT_ID,
      section: "meals",
    })
    expect(returnSearch({ section: "meals" })).toEqual({})
  })
})
