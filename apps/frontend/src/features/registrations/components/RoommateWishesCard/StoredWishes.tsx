import {
  type Roommate,
  type RoommateWishes,
} from "@/features/registrations/api/roommateWishSchemas"
import { NotConfirmedMark } from "@/features/registrations/components/RoommateWishesCard/NotConfirmedMark"

export function StoredWishes({
  data,
  selectedIds,
  emptyMessage = "Zatím jste nikoho nevybrali",
}: {
  data: RoommateWishes
  selectedIds?: string[]
  emptyMessage?: string
}) {
  const isDraft = selectedIds !== undefined
  const selected = isDraft
    ? selectedIds
        .map(
          (id) =>
            [...data.wishes, ...data.candidates].find((person) => person.registrationId === id) ??
            data.wishes.find((person) => person.registrationId === id),
        )
        .filter((person): person is Roommate => person !== undefined)
    : data.wishes
  if (selected.length > 0) {
    const candidateIds = new Set(data.candidates.map((person) => person.registrationId))
    return (
      <div className="space-y-1">
        {isDraft ? <p className="text-sm font-medium">Vybráno: {selected.length}</p> : null}
        <ul
          aria-label="Vybraní spolubydlící"
          className="flex flex-wrap gap-x-4 gap-y-1 text-sm"
        >
          {selected.map((wish) => (
            <li
              key={wish.registrationId}
              className="wrap-break-word"
            >
              {wish.name}
              {candidateIds.has(wish.registrationId) ? null : <NotConfirmedMark />}
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return <p className="text-sm text-muted-foreground">{emptyMessage}</p>
}
