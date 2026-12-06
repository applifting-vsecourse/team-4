import { todayInPrague } from "@/lib/date"

import { type RegistrationSummary } from "@/features/registrations/api/eventRegistrationSchemas"
import { type OverviewTerm } from "@/features/registrations/lib/overviewSummary"

// Data of the charts on Přehled akce (S5-06), derived from the registrations
// the server already sends.

const DAY_MS = 24 * 60 * 60 * 1000
/** The projection needs a pace; a shorter history says too little. */
const MIN_HISTORY_DAYS = 3
const PACE_DAYS = 7
/** A projection further than a year away says nothing. */
const MAX_PROJECTED_DAYS = 365

const isActive = (registration: RegistrationSummary) =>
  registration.terms.some((entry) => entry.status !== "cancelled")

/** Places in terms a registration asks for; a released term asks for none. */
const placesOf = (registration: RegistrationSummary) =>
  registration.terms.filter((entry) => entry.status !== "cancelled").length

const nextDay = (date: string) => {
  const next = new Date(`${date}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

export type CumulativePlaces = { date: string; total: number }

/**
 * Places in terms asked for so far, per Prague day from the first registration
 * to today (or the last registration), so a quiet end of the history stays visible.
 */
export function cumulativePlaces(
  registrations: RegistrationSummary[],
  now = new Date(),
): CumulativePlaces[] {
  const perDay = new Map<string, number>()
  for (const registration of registrations) {
    const received = new Date(registration.receivedAt)
    if (Number.isNaN(received.getTime())) continue
    const day = todayInPrague(received)
    perDay.set(day, (perDay.get(day) ?? 0) + placesOf(registration))
  }
  const days = [...perDay.keys()].sort()
  const first = days[0]
  const last = days.at(-1)
  if (!first || !last) return []
  const today = todayInPrague(now)
  const end = last > today ? last : today
  const series: CumulativePlaces[] = []
  let total = 0
  for (let day = first; day <= end; day = nextDay(day)) {
    total += perDay.get(day) ?? 0
    series.push({ date: day, total })
  }
  return series
}

export type FillProjection =
  { kind: "full" } | { kind: "daysLeft"; days: number } | { kind: "stalled" } | { kind: "unknown" }

/**
 * When the capacity fills at the pace of the last week. "unknown" while the
 * history is too short; "stalled" when nothing came in the last week.
 */
export function projectFill(
  series: CumulativePlaces[],
  capacity: number,
  now = new Date(),
): FillProjection {
  const total = series.at(-1)?.total ?? 0
  if (capacity > 0 && total >= capacity) return { kind: "full" }
  if (series.length < MIN_HISTORY_DAYS || capacity === 0) return { kind: "unknown" }
  const from = todayInPrague(new Date(now.getTime() - (PACE_DAYS - 1) * DAY_MS))
  const before = series.findLast((entry) => entry.date < from)?.total ?? 0
  const added = total - before
  // Cancellations can make the last week negative; that is no pace either.
  if (added <= 0) return { kind: "stalled" }
  // A history shorter than the window gives the pace over the days it has.
  const days = Math.ceil((capacity - total) / (added / Math.min(PACE_DAYS, series.length)))
  return days > MAX_PROJECTED_DAYS ? { kind: "unknown" } : { kind: "daysLeft", days }
}

export type FunnelStage = {
  key: "registered" | "confirmed" | "paid" | "placed"
  label: string
  count: number
}

/** Counts of active registrations matching each status filter, not steps in a funnel. */
export function funnelStages(
  allRegistrations: RegistrationSummary[],
  placedCount: number | undefined,
): FunnelStage[] {
  const registrations = allRegistrations.filter(isActive)
  const confirmed = registrations.filter((registration) =>
    registration.terms.some((entry) => entry.status === "confirmed"),
  )
  // Exactly the "paid" state, as the registration list filters it, so the count
  // is the list the stage opens.
  const paid = confirmed.filter((registration) => registration.paymentState === "paid")
  return [
    { key: "registered", label: "Aktivní přihlášky", count: registrations.length },
    { key: "confirmed", label: "Přihlášky s potvrzenou účastí", count: confirmed.length },
    {
      key: "paid",
      label: "Přihlášky se stavem platby „Zaplaceno“",
      count: paid.length,
    },
    ...(placedCount === undefined
      ? []
      : [
          {
            key: "placed" as const,
            label: "Přihlášky s pokojem v alespoň jednom termínu",
            count: placedCount,
          },
        ]),
  ]
}

export type TermMoney = {
  term: OverviewTerm
  paidMinor: number
  remainingMinor: number
}

/**
 * What each term has received and still lacks. A registration's amount and
 * payments are shared among its confirmed terms by their price.
 */
export function moneyByTerm(
  registrations: RegistrationSummary[],
  terms: OverviewTerm[],
): TermMoney[] {
  const money = new Map(terms.map((term) => [term.id, { paid: 0, remaining: 0 }]))
  for (const registration of registrations) {
    const confirmed = registration.terms.filter((entry) => entry.status === "confirmed")
    const weight = confirmed.reduce((sum, entry) => sum + entry.priceMinor, 0)
    if (weight === 0) continue
    const remaining = Math.max(0, registration.balanceMinor)
    const paid = Math.min(registration.paidMinor, registration.amountDueMinor)
    for (const entry of confirmed) {
      const share = entry.priceMinor / weight
      const target = money.get(entry.termId)
      if (!target) continue
      target.paid += paid * share
      target.remaining += remaining * share
    }
  }
  return terms.map((term) => ({
    term,
    paidMinor: Math.round(money.get(term.id)?.paid ?? 0),
    remainingMinor: Math.round(money.get(term.id)?.remaining ?? 0),
  }))
}
