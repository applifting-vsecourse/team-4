import { formatCalendarRange, formatPragueDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import {
  type ChangeKind,
  type ChangeSummaryData,
  type RegistrationChange,
} from "@/features/registrations/api/registrationChangeSchemas"
import { type RegistrationNeeds } from "@/features/registrations/api/registrationSchemas"
import {
  type ChangedValue,
  type ChangeSummaryProps,
} from "@/features/registrations/components/ChangeSummary"
import { genderText } from "@/features/registrations/lib/gender"
import {
  formatDiet,
  formatHealth,
  formatTransport,
} from "@/features/registrations/lib/registrationNeeds"

const FIELD_LABELS = {
  firstName: "Jméno",
  lastName: "Příjmení",
  phone: "Telefon",
  gender: "Pohlaví pro ubytování",
  genderOther: "Vlastní odpověď",
} as const

const valueText = (value: ChangeSummaryData["values"][number], side: "original" | "proposed") => {
  if (value.field === "gender") return genderText(value[side])
  if (value.field === "genderOther") return value[side] ?? "Neuvedeno"
  return value[side]
}

/** The balance as one signed line: a debt, settled, or an overpayment. */
const balanceText = (balanceMinor: number) => {
  if (balanceMinor > 0) return `Dluh ${formatCzk(balanceMinor)}`
  if (balanceMinor < 0) return `Přeplatek ${formatCzk(-balanceMinor)}`
  return "Vyrovnáno"
}

const NEEDS_PARTS = [
  { label: "Doprava tam", format: (needs: RegistrationNeeds) => formatTransport(needs, "there") },
  { label: "Doprava zpět", format: (needs: RegistrationNeeds) => formatTransport(needs, "back") },
  { label: "Strava", format: formatDiet },
  { label: "Zdravotní omezení", format: formatHealth },
]

/** A row per part of transport, diet and health that changes (F63). */
const needsRows = (needs: ChangeSummaryData["needs"]): ChangedValue[] =>
  needs
    ? NEEDS_PARTS.map(({ label, format }) => ({
        label,
        original: format(needs.original),
        proposed: format(needs.proposed),
      })).filter((row) => row.original !== row.proposed)
    : []

/** A term the registration holds, as the participant's review needs it. */
export type HeldTerm = Pick<
  ChangeSummaryData["terms"][number],
  "termId" | "label" | "startDate" | "endDate" | "priceMinor"
> & { status: NonNullable<ChangeSummaryData["terms"][number]["original"]> }

/**
 * The server's summary as the comparison tables show it. With the held terms
 * the term table lists every term of the change: those that stay, those that
 * are added and those that are removed (F35-2c).
 */
export function toSummaryProps(
  summary: ChangeSummaryData,
  heldTerms: HeldTerm[] = [],
): ChangeSummaryProps {
  const { original, proposed } = summary
  const isTermChanged = summary.terms.some((term) => term.original !== term.proposed)
  const kept = heldTerms
    .filter((held) => !summary.terms.some((term) => term.termId === held.termId))
    .map((held) => ({ ...held, original: held.status, proposed: held.status }))
  const terms = isTermChanged
    ? [...summary.terms, ...kept].sort(
        (a, b) => a.startDate.localeCompare(b.startDate) || a.termId.localeCompare(b.termId),
      )
    : []
  return {
    values: [
      ...summary.values.map((value) => ({
        label: FIELD_LABELS[value.field],
        original: valueText(value, "original"),
        proposed: valueText(value, "proposed"),
      })),
      // The organizer's questions (#485): by their own labels.
      ...summary.answers.map((answer) => ({
        label: answer.question,
        original: answer.original?.label ?? "Neuvedeno",
        proposed: answer.proposed?.label ?? "Neuvedeno",
      })),
      ...needsRows(summary.needs),
    ],
    terms: terms.map((term) => ({
      id: term.termId,
      label: term.label,
      dates: formatCalendarRange(term.startDate, term.endDate),
      price: formatCzk(term.priceMinor),
      original: term.original,
      proposed: term.proposed,
    })),
    // Money is compared only where a term changes; a data change alone has none.
    money: isTermChanged
      ? [
          {
            label: "K úhradě za potvrzené termíny",
            original: formatCzk(original.dueMinor),
            proposed: formatCzk(proposed.dueMinor),
          },
          {
            label: "Zaplaceno",
            original: formatCzk(original.paidMinor),
            proposed: formatCzk(proposed.paidMinor),
          },
          {
            label: "Saldo",
            original: balanceText(original.balanceMinor),
            proposed: balanceText(proposed.balanceMinor),
          },
        ]
      : [],
  }
}

/** What the change is about, e.g. "Přesun termínu". */
export function describeKinds(kinds: ChangeKind[]) {
  const labels: Record<ChangeKind, string> = {
    data: "Úprava údajů",
    move: "Přesun termínu",
    add_terms: "Přidání termínu",
    cancel_terms: "Odhlášení z termínu",
    cancel_all: "Odhlášení přihlášky",
  }
  return kinds.map((kind) => labels[kind]).join(", ")
}

/** The terms a change touches, e.g. "Turnus 1 → Turnus 3" or "Turnus 1, Turnus 2". */
export function describeTerms(change: Pick<RegistrationChange, "kinds" | "summary">) {
  const { terms } = change.summary
  const released = terms.filter((term) => term.proposed === "cancelled")
  const added = terms.filter(
    (term) =>
      (term.original === null || term.original === "cancelled") &&
      term.proposed !== null &&
      term.proposed !== "cancelled",
  )
  if (change.kinds.includes("move") && released.length > 0 && added.length > 0) {
    return `${released.map((term) => term.label).join(", ")} → ${added.map((term) => term.label).join(", ")}`
  }
  return terms.map((term) => term.label).join(", ")
}

/** One history line, e.g. "Přesun termínu schválen". */
export function describeHistoryEntry(change: RegistrationChange) {
  const what = describeKinds(change.kinds)
  const outcome = {
    pending: "odesláno k schválení",
    applied: "provedeno",
    approved: "schváleno",
    rejected: "zamítnuto",
  }[change.status]
  return `${what} (${describeTerms(change)}) – ${outcome}`
}

export const formatChangeTime = (value: string) => formatPragueDateTime(value)

/** Who made the change (F10-1): the organizer by name where the view knows it. */
export function describeAuthor(change: Pick<RegistrationChange, "author">) {
  if (change.author.role === "participant") return "Účastník"
  return change.author.name ? `Organizátor ${change.author.name}` : "Organizátor"
}

/** One entry of Historie změn: what, who, when, and the original and new values. */
export function historyEntryOf(change: RegistrationChange) {
  return {
    id: change.id,
    at: formatChangeTime(change.decidedAt ?? change.createdAt),
    text: describeHistoryEntry(change),
    author: describeAuthor(change),
    summary: toSummaryProps(change.summary),
  }
}
