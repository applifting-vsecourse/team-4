import type { ProposalPerson } from "@/features/accommodation/lib/roomProposalView"

export function countWithCzechNoun(value: number, one: string, few: string, many: string) {
  const noun = value === 1 ? one : value >= 2 && value <= 4 ? few : many
  return `${value} ${noun}`
}

export const ROOM_WARNING_TEXT = {
  mixed: "Zamčení účastníci patří do různých skupin. Návrh pokoj ponechá a nikoho nepřidá.",
  overCapacity: "Zamčených osob je víc než lůžek. Návrh pokoj ponechá a nikoho nepřidá.",
}

/** What the proposal would change for the person; null when nothing. */
export function personChangeText(person: ProposalPerson): string | null {
  switch (person.change) {
    case "new":
      return "Nové umístění"
    case "moved":
      return person.savedRoom ? `Z ${person.savedRoom}` : "Přesun"
    case "removed":
      return person.savedRoom ? `Odebrání z ${person.savedRoom}` : "Odebrání"
    default:
      return null
  }
}
