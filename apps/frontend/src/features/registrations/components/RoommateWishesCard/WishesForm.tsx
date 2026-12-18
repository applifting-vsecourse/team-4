import { useMemo, useState } from "react"
import { IconSearch, IconX } from "@tabler/icons-react"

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

import {
  type Roommate,
  type RoommateWishes,
} from "@/features/registrations/api/roommateWishSchemas"
import { NotConfirmedMark } from "@/features/registrations/components/RoommateWishesCard/NotConfirmedMark"
import { NO_ROOMMATE_CANDIDATES } from "@/features/registrations/lib/roommateWishes"

/** As many as the backend stores (`MAX_ROOMMATE_WISHES`). */
const MAX_WISHES = 20

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("cs")
}

type WishesFormProps = {
  data: RoommateWishes
  /** Registration ids of the people picked so far, in the order they were added. */
  selected: string[]
  onChange: (selected: string[]) => void
  onDone: (isApplied: boolean) => void
}

export function WishesForm({ data, selected, onChange, onDone }: WishesFormProps) {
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
            {selected.length > 0 ? (
              <ul
                aria-label="Vybraní spolubydlící"
                className="flex flex-wrap gap-1"
              >
                {selected.map((id) => {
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
            <p className="py-4 text-center text-sm text-muted-foreground">
              {NO_ROOMMATE_CANDIDATES}
            </p>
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
