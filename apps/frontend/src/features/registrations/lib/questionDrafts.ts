import {
  MAX_OPTIONS,
  MIN_OPTIONS,
  type ManagedQuestion,
  type QuestionDraft,
} from "@/features/registrations/api/questionSchemas"

/** An option as edited; `id` only once it is saved. */
export type DraftOption = { key: string; id?: string; label: string }

/** A question as edited; `key` stays stable for React and focus, `id` only once saved. */
export type Draft = {
  key: string
  id?: string
  label: string
  isRequired: boolean
  options: DraftOption[]
}

/** The first field that stops the save, with what to fix. */
export type InvalidField = {
  questionKey: string
  field: "label" | "option"
  optionKey?: string
  message: string
}

let nextKey = 0
export const newKey = () => `new-${(nextKey += 1)}`

export const toDrafts = (questions: ManagedQuestion[]): Draft[] =>
  questions.map((question) => ({
    key: question.id,
    id: question.id,
    label: question.label,
    isRequired: question.isRequired,
    options: question.options.map((option) => ({
      key: option.id,
      id: option.id,
      label: option.label,
    })),
  }))

export const toSaved = (drafts: Draft[]): QuestionDraft[] =>
  drafts.map((draft) => ({
    ...(draft.id ? { id: draft.id } : {}),
    label: draft.label,
    isRequired: draft.isRequired,
    options: draft.options.map((option) => ({
      ...(option.id ? { id: option.id } : {}),
      label: option.label,
    })),
  }))

export const blankQuestion = (): Draft => ({
  key: newKey(),
  label: "",
  isRequired: false,
  options: [
    { key: newKey(), label: "" },
    { key: newKey(), label: "" },
  ],
})

/** The question's name in the list, also before it has any text. */
export const draftName = (draft: Draft) => draft.label.trim() || "Nová otázka"

const USED_BY: Record<"hard" | "soft", string> = {
  hard: "Pokoje se podle ní dělí v Pravidlech ubytování",
  soft: "Návrh pokojů ji používá jako preferenci",
}

/** Why a question cannot be removed, or null when it can. */
export const keptBecause = (saved: ManagedQuestion | undefined) =>
  saved?.usedBy
    ? `${USED_BY[saved.usedBy]}, proto ji nelze odebrat ani z ní odebrat možnost.`
    : saved?.isAnswered
      ? "Účastníci na ni už odpověděli, proto ji nelze odebrat. Zvolené možnosti zůstávají."
      : null

export const optionsCount = (count: number) =>
  `${count} ${count === 1 ? "možnost" : count >= 2 && count <= 4 ? "možnosti" : "možností"}`

/** The first problem in form order, so the save can open and focus it. */
export const validateDrafts = (drafts: Draft[]): InvalidField | null => {
  for (const draft of drafts) {
    if (!draft.label.trim()) {
      return { questionKey: draft.key, field: "label", message: "Vyplňte text otázky." }
    }
    if (draft.options.length < MIN_OPTIONS || draft.options.length > MAX_OPTIONS) {
      return {
        questionKey: draft.key,
        field: "option",
        optionKey: draft.options[0]?.key,
        message: `Otázka potřebuje ${MIN_OPTIONS}–${MAX_OPTIONS} možností odpovědi.`,
      }
    }
    const optionLabels = draft.options.map((option) => option.label.trim())
    const emptyIndex = optionLabels.findIndex((option) => !option)
    if (emptyIndex >= 0) {
      return {
        questionKey: draft.key,
        field: "option",
        optionKey: draft.options[emptyIndex]!.key,
        message: "Vyplňte všechny možnosti odpovědi.",
      }
    }
    const seen = new Set<string>()
    const duplicateIndex = optionLabels.findIndex((option) => {
      const normalized = option.toLocaleLowerCase("cs")
      if (seen.has(normalized)) return true
      seen.add(normalized)
      return false
    })
    if (duplicateIndex >= 0) {
      return {
        questionKey: draft.key,
        field: "option",
        optionKey: draft.options[duplicateIndex]!.key,
        message: "Možnosti odpovědi se opakují.",
      }
    }
  }
  return null
}
