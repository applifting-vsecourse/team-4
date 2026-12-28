import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { readApiError } from "@/lib/apiError"

import {
  organizerRoommateWishesQueryOptions,
  roommateWishesQueryOptions,
} from "@/features/registrations/api/roommateWishQueryOptions"
import { ChangeReviewDialog } from "@/features/registrations/components/ChangeReviewDialog/ChangeReviewDialog"
import { StoredWishes } from "@/features/registrations/components/RoommateWishesCard/StoredWishes"
import { WishesForm } from "@/features/registrations/components/RoommateWishesCard/WishesForm"
import { NO_ROOMMATE_CANDIDATES } from "@/features/registrations/lib/roommateWishes"

type RoommateWishesCardProps = {
  registrationId: string
  organizerScope?: { organizationId: string; eventId: string }
  isReadOnly?: boolean
  headingWeight?: "normal" | "semibold"
  /** Inside the participant form, apply the dialog selection to its unsaved draft. */
  isInsideChange?: boolean
  selectedIds?: string[]
  onSelectedIdsChange?: (ids: string[]) => void
  expectedVersion?: number
  onReload?: () => void
}

// Moje přihlášky → Detail přihlášky → Ubytování (S4-05): the confirmed
// participant's wish to share a room with other confirmed participants of the
// event. Within the edit form, this is a draft included in its final submission.
export function RoommateWishesCard({
  registrationId,
  organizerScope,
  isReadOnly = false,
  headingWeight = "semibold",
  isInsideChange = false,
  selectedIds,
  onSelectedIdsChange,
  expectedVersion,
  onReload,
}: RoommateWishesCardProps) {
  const participantQuery = useQuery({
    ...roommateWishesQueryOptions(registrationId),
    enabled: organizerScope === undefined,
  })
  const organizerQuery = useQuery({
    ...organizerRoommateWishesQueryOptions(
      organizerScope?.organizationId ?? "",
      organizerScope?.eventId ?? "",
      registrationId,
    ),
    enabled: organizerScope !== undefined,
  })
  const query = organizerScope ? organizerQuery : participantQuery
  const [draft, setDraft] = useState<string[] | null>(null)
  const [prepared, setPrepared] = useState<string[] | null>(null)
  const [isReviewOpen, setIsReviewOpen] = useState(false)
  const isEditing = draft !== null
  const { data } = query
  const chosenIds = selectedIds ?? prepared ?? data?.wishes.map((wish) => wish.registrationId) ?? []
  // The registration stopped being confirmed: no retry helps.
  const isUnavailable =
    query.isError && readApiError(query.error).code === "roommate_wishes_unavailable"

  const action =
    !isReadOnly &&
    data &&
    (onSelectedIdsChange !== undefined || expectedVersion !== undefined) &&
    !isEditing &&
    !isUnavailable &&
    (data.wishes.length > 0 || data.candidates.length > 0) ? (
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setDraft(chosenIds ?? data.wishes.map((wish) => wish.registrationId))}
      >
        {chosenIds && chosenIds.length > 0 ? "Upravit výběr" : "Vybrat spolubydlící"}
      </Button>
    ) : null

  return (
    <div className={isReadOnly ? "space-y-1" : "space-y-3"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2
            className={`text-sm ${headingWeight === "normal" ? "font-normal!" : "font-semibold"}`}
          >
            Přání na spolubydlící
          </h2>
          {isInsideChange && !isReadOnly ? (
            <p className="text-sm text-muted-foreground">
              Jde o přání, společný pokoj není zaručen.
            </p>
          ) : null}
        </div>
        {!isEditing ? action : null}
        {prepared && !isReviewOpen ? (
          <Button
            type="button"
            size="sm"
            onClick={() => setIsReviewOpen(true)}
          >
            Zkontrolovat změny
          </Button>
        ) : null}
      </div>
      {isUnavailable ? (
        // The registration stopped being confirmed: no retry helps.
        <p className="text-sm text-muted-foreground">
          Přání na spolubydlící jsou dostupná jen s potvrzenou účastí.
        </p>
      ) : data ? (
        isEditing ? (
          <WishesForm
            data={data}
            selected={draft}
            onChange={setDraft}
            onDone={(isApplied) => {
              if (isApplied && draft !== null) {
                if (onSelectedIdsChange) onSelectedIdsChange(draft)
                else {
                  setPrepared(draft)
                  setIsReviewOpen(true)
                }
              }
              setDraft(null)
            }}
          />
        ) : (
          <StoredWishes
            data={data}
            selectedIds={chosenIds ?? undefined}
            emptyMessage={
              data.candidates.length === 0 && data.wishes.length === 0
                ? NO_ROOMMATE_CANDIDATES
                : isReadOnly
                  ? "Zatím nemáte nikoho vybraného."
                  : undefined
            }
          />
        )
      ) : query.isError ? (
        <LoadError
          title="Spolubydlící se nepodařilo načíst"
          isRetrying={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : (
        <LoadingBlock label="Načítání spolubydlících">
          <Skeleton className="h-12 w-full" />
        </LoadingBlock>
      )}
      {isReviewOpen && prepared && data && expectedVersion !== undefined ? (
        <ChangeReviewDialog
          target={{ kind: "own", registrationId }}
          proposal={{ moves: [], cancelledTermIds: [] }}
          openedVersion={expectedVersion}
          roommateRegistrationIds={prepared}
          originalRoommates={data.wishes}
          proposedRoommates={[...data.wishes, ...data.candidates]
            .filter(
              (person, index, list) =>
                list.findIndex((other) => other.registrationId === person.registrationId) === index,
            )
            .filter((person) => prepared.includes(person.registrationId))}
          onClose={() => setIsReviewOpen(false)}
          onReload={() => {
            setIsReviewOpen(false)
            onReload?.()
          }}
          onDone={() => {
            toast.success("Přání na spolubydlící je uložené.")
            setIsReviewOpen(false)
            setPrepared(null)
          }}
        />
      ) : null}
    </div>
  )
}
