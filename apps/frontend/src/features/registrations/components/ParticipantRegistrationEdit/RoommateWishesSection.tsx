import { RoommateWishesCard } from "@/features/registrations/components/RoommateWishesCard/RoommateWishesCard"

export function RoommateWishesSection({
  registrationId,
  isInsideChange = false,
  selectedIds,
  onSelectedIdsChange,
  expectedVersion,
  onReload,
}: {
  registrationId: string
  isInsideChange?: boolean
  selectedIds?: string[]
  onSelectedIdsChange?: (ids: string[]) => void
  expectedVersion?: number
  onReload?: () => void
}) {
  return (
    <section
      aria-label="Přání na spolubydlící"
      className="space-y-3"
    >
      <RoommateWishesCard
        registrationId={registrationId}
        isInsideChange={isInsideChange}
        selectedIds={selectedIds}
        onSelectedIdsChange={onSelectedIdsChange}
        expectedVersion={expectedVersion}
        onReload={onReload}
      />
    </section>
  )
}
