import type { SoftPreferenceItem } from "@/features/accommodation/api/roomProposalSchemas"
import type { AttributeLabels } from "@/features/accommodation/lib/evaluationView"

/** The name of a preference in the list and the menu; a question by the event's labels. */
export const preferenceLabel = (id: string, wishes: string, labels: AttributeLabels) =>
  id === wishes ? "Přání na spolubydlící" : labels.attribute(id)

/** The same ranking and the same neutral answers of each item (in any order). */
export const samePreferences = (a: SoftPreferenceItem[], b: SoftPreferenceItem[]) =>
  a.length === b.length &&
  a.every((item, index) => {
    const other = b[index]!
    const values = new Set(item.neutralValues ?? [])
    const otherValues = other.neutralValues ?? []
    return (
      item.id === other.id &&
      values.size === otherValues.length &&
      otherValues.every((value) => values.has(value))
    )
  })

/** The item with one answer counted as neutral, or no longer. */
export const withNeutral = (
  item: SoftPreferenceItem,
  value: string,
  isNeutral: boolean,
): SoftPreferenceItem => {
  const neutral = (item.neutralValues ?? []).filter((v) => v !== value)
  return { ...item, neutralValues: isNeutral ? [...neutral, value] : neutral }
}
