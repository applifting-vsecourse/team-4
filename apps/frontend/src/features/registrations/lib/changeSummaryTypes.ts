import { type TermParticipation } from "@/lib/participation"

/** A personal or contact value, or a part of the needs, the change replaces. */
export type ChangedValue = { label: string; original: string; proposed: string }

/** A term the change touches; null on the side where the term is not part of the registration. */
export type AffectedTerm = {
  id: string
  label: string
  /** Already formatted, e.g. "20. 11. – 22. 11. 2026". */
  dates: string
  /** Already formatted, e.g. "2 400 Kč". */
  price: string
  original: TermParticipation | null
  proposed: TermParticipation | null
}

/** One line of the price and balance, already formatted. */
export type MoneyLine = { label: string; original: string; proposed: string }

/** What the comparison of a change shows: changed values, affected terms and money. */
export type ChangeSummaryContent = {
  values?: ChangedValue[]
  terms?: AffectedTerm[]
  money?: MoneyLine[]
}
