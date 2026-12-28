import { z } from "zod"

import { formatCalendarRange } from "@/lib/date"

import { type Room, type RoomInput, type TermOccupancy } from "@/features/rooms/api/roomSchemas"

/** The settings of a room in one term, as entered. */
export type RoomTermSetting = {
  termId: string
  termLabel: string
  /** Already formatted, e.g. "4.–17. 7. 2027". */
  dates: string
  isAvailable: boolean
  beds: string
  extraBeds: string
  bedsError?: string
  extraBedsError?: string
  /** Base beds were typed for this term itself, so the default no longer fills them. */
  isBedsCustom?: boolean
}

const MAX_BEDS = 1000
const MAX_LABEL = 100

/** The dialog's rows: the room's saved settings, or empty ones for a new room. */
export function toTermSettings(terms: TermOccupancy[], room?: Room): RoomTermSetting[] {
  return terms.map((term) => {
    const saved = room?.terms.find((roomTerm) => roomTerm.termId === term.id)
    // A term the room was saved as unavailable in without any beds starts blank,
    // so switching it on does not leave zeros to delete. Extra beds always start at 0.
    const isUnset = saved && !saved.isAvailable && saved.baseBeds === 0 && saved.extraBeds === 0
    return {
      termId: term.id,
      termLabel: term.label,
      dates: formatCalendarRange(term.startDate, term.endDate),
      isAvailable: saved?.isAvailable ?? true,
      beds: saved && !isUnset ? String(saved.baseBeds) : "",
      extraBeds: saved && !isUnset ? String(saved.extraBeds) : "0",
    }
  })
}

/** A non-negative whole number, or the message to show at the field. */
export function parseBeds(value: string): { beds: number } | { error: string } {
  const text = value.trim()
  if (!/^\d+$/.test(text)) return { error: "Zadejte nezáporné celé číslo." }
  const beds = Number(text)
  if (beds > MAX_BEDS) return { error: `Nejvýše ${MAX_BEDS}.` }
  return { beds }
}

export type RoomFormResult =
  | { input: RoomInput }
  | {
      labelError?: string
      terms: RoomTermSetting[]
    }

/**
 * Validates the whole form. An available term needs both numbers. A switched-off
 * term is not validated: what it holds is saved when it is a valid number and
 * as 0 otherwise.
 */
export function readRoomForm(label: string, terms: RoomTermSetting[]): RoomFormResult {
  const trimmed = label.trim()
  const labelError =
    trimmed === ""
      ? "Vyplňte označení."
      : trimmed.length > MAX_LABEL
        ? `Označení může mít nejvýše ${MAX_LABEL} znaků.`
        : undefined

  const parseField = (term: RoomTermSetting, value: string) => {
    const parsed = parseBeds(value)
    return !term.isAvailable && "error" in parsed ? { beds: 0 } : parsed
  }

  const parsed = terms.map((term) => ({
    term,
    beds: parseField(term, term.beds),
    extraBeds: parseField(term, term.extraBeds),
  }))

  if (labelError || parsed.some(({ beds, extraBeds }) => "error" in beds || "error" in extraBeds)) {
    return {
      labelError,
      terms: parsed.map(({ term, beds, extraBeds }) => ({
        ...term,
        bedsError: "error" in beds ? beds.error : undefined,
        extraBedsError: "error" in extraBeds ? extraBeds.error : undefined,
      })),
    }
  }

  return {
    input: {
      label: trimmed,
      terms: parsed.map(({ term, beds, extraBeds }) => ({
        termId: term.termId,
        isAvailable: term.isAvailable,
        baseBeds: "beds" in beds ? beds.beds : 0,
        extraBeds: "beds" in extraBeds ? extraBeds.beds : 0,
      })),
    },
  }
}

const termSettingSchema = z.object({
  termId: z.string(),
  termLabel: z.string(),
  dates: z.string(),
  isAvailable: z.boolean(),
  beds: z.string(),
  extraBeds: z.string(),
  isBedsCustom: z.boolean().optional(),
})

/**
 * The room form's values for react-hook-form, with `readRoomForm` reporting each
 * wrong field. The resolver's output is the entered values; `readRoomForm`
 * turns them into the API input.
 */
export const roomFormSchema = z
  .object({
    label: z.string(),
    /** Fills the base beds of every term not typed separately; not validated itself. */
    defaultBeds: z.string(),
    terms: z.array(termSettingSchema),
  })
  .superRefine((values, context) => {
    const result = readRoomForm(values.label, values.terms)
    if ("input" in result) return
    if (result.labelError) {
      context.addIssue({ code: "custom", path: ["label"], message: result.labelError })
    }
    result.terms.forEach((term, index) => {
      if (term.bedsError) {
        context.addIssue({
          code: "custom",
          path: ["terms", index, "beds"],
          message: term.bedsError,
        })
      }
      if (term.extraBedsError) {
        context.addIssue({
          code: "custom",
          path: ["terms", index, "extraBeds"],
          message: term.extraBedsError,
        })
      }
    })
  })

export type RoomFormValues = z.infer<typeof roomFormSchema>
