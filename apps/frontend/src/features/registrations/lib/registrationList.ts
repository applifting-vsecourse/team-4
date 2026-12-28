import { type TermParticipation } from "@/lib/participation"
import { normalizeSearch } from "@/lib/search"

import {
  type RegistrationFilter,
  type RegistrationSummary,
} from "@/features/registrations/api/eventRegistrationSchemas"

export type ListTerm = {
  id: string
  label: string
  startDate: string
  endDate: string
  capacity?: number
}

type RegistrationListRow = { registration: RegistrationSummary; status: TermParticipation }
export type RegistrationGroup = { term: ListTerm; rows: RegistrationListRow[] }
export type RegistrationView = {
  shown: RegistrationSummary[]
  groups: RegistrationGroup[]
  isFiltered: boolean
  occurrenceCount: number
}

export function getRegistrationView(
  registrations: RegistrationSummary[],
  terms: ListTerm[],
  filter: RegistrationFilter,
): RegistrationView {
  const normalizedQuery = normalizeSearch(filter.q)
  const shown = registrations.filter((registration) => {
    const doesMatchQuery =
      !normalizedQuery ||
      normalizeSearch(
        `${registration.firstName} ${registration.lastName} ${registration.email}`,
      ).includes(normalizedQuery)
    const doesMatchPayment =
      !filter.payment ||
      (filter.payment === "owing"
        ? registration.balanceMinor > 0
        : registration.paymentState === filter.payment)
    return doesMatchQuery && doesMatchPayment
  })
  const isFiltered = Boolean(filter.termId ?? filter.status ?? filter.payment ?? normalizedQuery)
  const groups = terms
    .filter((term) => !filter.termId || term.id === filter.termId)
    .map((term) => ({
      term,
      rows: shown.flatMap((registration): RegistrationListRow[] =>
        registration.terms
          .filter(
            (entry) =>
              entry.termId === term.id && (!filter.status || entry.status === filter.status),
          )
          .map((entry) => ({ registration, status: entry.status })),
      ),
    }))
    .filter((group) => group.rows.length > 0)

  return {
    shown,
    groups,
    isFiltered,
    occurrenceCount: groups.reduce((count, group) => count + group.rows.length, 0),
  }
}

export function registrationCountLabel(view: RegistrationView, total: number) {
  const responseSuffix =
    view.shown.length === 0 || view.shown.length > 4
      ? " odpovídajících filtrům"
      : " odpovídající filtrům"
  const shownCount = `${view.shown.length} ${czech(
    view.shown.length,
    "unikátní přihláška",
    "unikátní přihlášky",
    "unikátních přihlášek",
  )}${view.isFiltered ? responseSuffix : ""}`
  const occurrences = `${view.occurrenceCount} ${czech(
    view.occurrenceCount,
    "výskyt v termínu",
    "výskyty v termínech",
    "výskytů v termínech",
  )}`
  const totalCount = `${total} ${czech(total, "přihláška", "přihlášky", "přihlášek")}`

  return `Zobrazeno ${shownCount} · ${occurrences} · celkem ${totalCount} v akci`
}

// "31 přihlášek · volno 12 míst": the free places only for the unfiltered
// list, where every confirmed registration of the term is a row.
export function groupSummary(term: ListTerm, rows: RegistrationListRow[], isFiltered: boolean) {
  const count = `${rows.length} ${czech(rows.length, "přihláška", "přihlášky", "přihlášek")}`
  if (isFiltered || term.capacity === undefined) return count
  const free = term.capacity - rows.filter((row) => row.status === "confirmed").length
  return free > 0
    ? `${count} · volno ${free} ${czech(free, "místo", "místa", "míst")}`
    : `${count} · plno`
}

const czech = (count: number, one: string, few: string, many: string) =>
  count === 1 ? one : count >= 2 && count <= 4 ? few : many
