import { todayInPrague } from "@/lib/date"

import { type RegistrationSummary } from "@/features/registrations/api/eventRegistrationSchemas"

export type OverviewTerm = {
  id: string
  label: string
  startDate: string
  endDate: string
  capacity: number
}

export type TermOccupancy = {
  term: OverviewTerm
  confirmed: number
  /** Waiting for the organizer's evaluation. */
  pending: number
  waitlisted: number
}

export type OverviewSummary = {
  registrationCount: number
  terms: TermOccupancy[]
  confirmedTotal: number
  capacityTotal: number
  waitlistedTotal: number
  amountDueMinor: number
  paidMinor: number
  /** What participants still owe; overpayments do not reduce it. */
  debtMinor: number
  paidCount: number
  partialCount: number
  unpaidCount: number
}

// Derives the event overview from the event's registrations. Amounts come
// from the server per registration; this only adds them up.
export function summarizeEvent(
  allRegistrations: RegistrationSummary[],
  terms: OverviewTerm[],
): OverviewSummary {
  // A registration whose terms were all released no longer counts as a person.
  const registrations = allRegistrations.filter((registration) =>
    registration.terms.some((entry) => entry.status !== "cancelled"),
  )
  const occupancy = terms.map((term) => {
    const states = registrations.flatMap((registration) =>
      registration.terms.filter((entry) => entry.termId === term.id).map((entry) => entry.status),
    )
    return {
      term,
      confirmed: states.filter((status) => status === "confirmed").length,
      pending: states.filter((status) => status === "pending").length,
      waitlisted: states.filter((status) => status === "waitlisted").length,
    }
  })
  const countState = (state: RegistrationSummary["paymentState"]) =>
    registrations.filter((registration) => registration.paymentState === state).length

  return {
    registrationCount: registrations.length,
    terms: occupancy,
    confirmedTotal: occupancy.reduce((sum, entry) => sum + entry.confirmed, 0),
    capacityTotal: terms.reduce((sum, term) => sum + term.capacity, 0),
    waitlistedTotal: occupancy.reduce((sum, entry) => sum + entry.waitlisted, 0),
    amountDueMinor: registrations.reduce(
      (sum, registration) => sum + registration.amountDueMinor,
      0,
    ),
    paidMinor: registrations.reduce((sum, registration) => sum + registration.paidMinor, 0),
    debtMinor: registrations.reduce(
      (sum, registration) => sum + Math.max(0, registration.balanceMinor),
      0,
    ),
    paidCount: countState("paid") + countState("overpaid"),
    partialCount: countState("partial"),
    unpaidCount: countState("unpaid"),
  }
}

export type DailyApplications = { date: string; count: number }

const nextDay = (date: string) => {
  const next = new Date(`${date}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

// Registrations received per Prague calendar day, from the first one to the
// last, days without any included. A registration counts once however many
// terms it has, and stays counted when it was cancelled later.
export function countApplicationsByDay(registrations: RegistrationSummary[]): DailyApplications[] {
  const counts = new Map<string, number>()
  for (const registration of registrations) {
    const received = new Date(registration.receivedAt)
    if (Number.isNaN(received.getTime())) continue
    const day = todayInPrague(received)
    counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  const days = [...counts.keys()].sort()
  const first = days[0]
  const last = days.at(-1)
  if (!first || !last) return []
  const series: DailyApplications[] = []
  for (let day = first; day <= last; day = nextDay(day)) {
    series.push({ date: day, count: counts.get(day) ?? 0 })
  }
  return series
}

/** Registrations received on the last `days` Prague days, today included. */
export function countRecentApplications(
  series: DailyApplications[],
  days: number,
  now = new Date(),
) {
  const cutoff = new Date(now)
  cutoff.setUTCDate(cutoff.getUTCDate() - (days - 1))
  const from = todayInPrague(cutoff)
  return series.filter((entry) => entry.date >= from).reduce((sum, entry) => sum + entry.count, 0)
}

/**
 * The `limit` terms to show: those still running or ahead, nearest first; all
 * of them when every term is over.
 */
export function nearestTerms(
  entries: TermOccupancy[],
  limit: number,
  today = todayInPrague(),
): TermOccupancy[] {
  const upcoming = entries.filter(({ term }) => term.endDate >= today)
  return (upcoming.length > 0 ? upcoming : entries)
    .toSorted((a, b) => a.term.startDate.localeCompare(b.term.startDate))
    .slice(0, limit)
}
