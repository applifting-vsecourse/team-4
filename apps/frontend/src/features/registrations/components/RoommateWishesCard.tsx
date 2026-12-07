import { useMemo, useState } from "react"
import { IconSearch, IconX } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { readApiError } from "@/lib/apiError"

import {
  organizerRoommateWishesQueryOptions,
  roommateWishesQueryOptions,
} from "@/features/registrations/api/roommateWishQueryOptions"
import {
  type Roommate,
  type RoommateWishes,
} from "@/features/registrations/api/roommateWishSchemas"
import { ChangeReviewDialog } from "@/features/registrations/components/ChangeReviewDialog"

const NO_CANDIDATES = "Na akci zatím nejsou další potvrzení účastníci."

/** As many as the backend stores (`MAX_ROOMMATE_WISHES`). */
const MAX_WISHES = 20

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("cs")
}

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
                ? NO_CANDIDATES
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

// The candidates are the other confirmed participants: anyone chosen who isn't
// one of them is no longer confirmed. A stored wish stays until it is removed.
function NotConfirmedMark() {
  return <span className="text-muted-foreground"> · už není potvrzený účastník</span>
}

function StoredWishes({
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

type WishesFormProps = {
  data: RoommateWishes
  /** Registration ids of the people picked so far, in the order they were added. */
  selected: string[]
  onChange: (selected: string[]) => void
  onDone: (isApplied: boolean) => void
}

function WishesForm({ data, selected, onChange, onDone }: WishesFormProps) {
  const [search, setSearch] = useState("")

  // A stored wish may name someone who is no longer a candidate; it can still be
  // removed. Names seen once are kept, so a pick that a reload drops keeps its name.
  const [known, setKnown] = useState(() => new Map<string, Roommate>())
  const people = useMemo(() => {
    const byId = new Map(known)
    for (const person of [...data.wishes, ...data.candidates]) {
      byId.set(person.registrationId, person)
    }
    return byId
  }, [data, known])
  if (people.size !== known.size) setKnown(people)

  const isFull = selected.length >= MAX_WISHES
  const candidateIds = new Set(data.candidates.map((person) => person.registrationId))
  const unavailableSelectedIds = selected.filter((id) => !candidateIds.has(id))
  const filteredCandidates = data.candidates.filter((person) =>
    normalizeSearch(person.name).includes(normalizeSearch(search.trim())),
  )
  const toggle = (registrationId: string) => {
    if (selected.includes(registrationId)) {
      onChange(selected.filter((id) => id !== registrationId))
    } else if (!isFull) {
      onChange([...selected, registrationId])
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onDone(false)
      }}
    >
      <DialogContent
        className="flex max-h-dialog min-h-0 w-full flex-col overflow-hidden sm:max-w-lg"
        showCloseButton={false}
      >
        <DialogHeader className="shrink-0 text-left">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <DialogTitle>Výběr spolubydlících</DialogTitle>
            <span
              aria-live="polite"
              className="text-sm font-normal text-muted-foreground"
            >
              Vybráno: {selected.length}
            </span>
          </div>
          <DialogDescription>
            Vyberte potvrzené účastníky akce, se kterými chcete bydlet.
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          aria-label="Výběr spolubydlících"
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            onDone(true)
          }}
        >
          <div className="min-h-0 pb-4">
            {unavailableSelectedIds.length > 0 ? (
              <ul
                aria-label="Vybraní spolubydlící"
                className="flex flex-wrap gap-1"
              >
                {unavailableSelectedIds.map((id) => {
                  const name = people.get(id)?.name ?? ""
                  return (
                    <li key={id}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        className="h-auto min-h-7 max-w-full whitespace-normal"
                        aria-label={`Odebrat ${name}`}
                        onClick={() => toggle(id)}
                      >
                        <span className="flex items-center gap-1">
                          <span className="leading-tight break-words">
                            {name}
                            {candidateIds.has(id) ? null : <NotConfirmedMark />}
                          </span>
                          <IconX
                            aria-hidden
                            className="size-4"
                          />
                        </span>
                      </Button>
                    </li>
                  )
                })}
              </ul>
            ) : null}
          </div>
          {isFull ? (
            <p className="pb-3 text-sm text-muted-foreground">
              Vybrat lze nejvýš {MAX_WISHES} spolubydlících.
            </p>
          ) : null}
          {data.candidates.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">{NO_CANDIDATES}</p>
          ) : (
            <div className="-mx-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-md bg-popover text-popover-foreground">
              <div className="flex h-10 shrink-0 items-center gap-2 rounded-md px-3 focus-within:ring-2 focus-within:ring-ring focus-within:ring-inset">
                <IconSearch
                  aria-hidden
                  className="size-4 shrink-0 opacity-50"
                />
                <Input
                  type="search"
                  variant="search"
                  aria-label="Hledat účastníka"
                  placeholder="Hledat účastníka…"
                  value={search}
                  onChange={(event) => setSearch(event.currentTarget.value)}
                />
              </div>
              <div className="min-h-0 flex-1 scroll-py-1 overflow-y-auto">
                <fieldset
                  aria-label="Potvrzení účastníci"
                  className="flex flex-col gap-0 p-1"
                >
                  <legend className="sr-only">Potvrzení účastníci</legend>
                  {filteredCandidates.length === 0 ? (
                    <p className="py-6 text-center text-sm">Nikdo nenalezen.</p>
                  ) : (
                    filteredCandidates.map((candidate) => {
                      const isSelected = selected.includes(candidate.registrationId)
                      const isDisabled = isFull && !isSelected
                      return (
                        <label
                          key={candidate.registrationId}
                          htmlFor={`roommate-${candidate.registrationId}`}
                          className={`flex min-w-0 items-start gap-3 rounded-sm px-2 py-2 text-sm ${isDisabled ? "cursor-default" : "cursor-pointer hover:bg-muted has-[:focus-visible]:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-inset"}`}
                        >
                          <Checkbox
                            id={`roommate-${candidate.registrationId}`}
                            checked={isSelected}
                            disabled={isDisabled}
                            onCheckedChange={() => toggle(candidate.registrationId)}
                          />
                          <span className="min-w-0 flex-1 wrap-break-word">{candidate.name}</span>
                        </label>
                      )
                    })
                  )}
                </fieldset>
              </div>
            </div>
          )}
          <DialogFooter className="mt-3 shrink-0">
            <div className="flex gap-2 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => onDone(false)}
              >
                Zrušit
              </Button>
              <Button type="submit">Použít výběr</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
