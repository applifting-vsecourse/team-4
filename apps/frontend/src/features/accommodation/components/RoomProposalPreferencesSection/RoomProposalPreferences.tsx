import { useState } from "react"
import type { ReactNode } from "react"
import { IconPlus } from "@tabler/icons-react"

import { FormError } from "@/components/FormError"
import { PendingButton } from "@/components/PendingButton"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FieldDescription, FieldLegend } from "@/components/ui/field"
import { useSortableList } from "@/hooks/useSortableList"
import { cn } from "@/lib/utils"

import type { EventAttribute } from "@/features/accommodation/api/evaluationSchemas"
import type { SoftPreferenceItem } from "@/features/accommodation/api/roomProposalSchemas"
import { RankedPreference } from "@/features/accommodation/components/RoomProposalPreferencesSection/RankedPreference"
import { attributeLabels } from "@/features/accommodation/lib/evaluationView"
import {
  preferenceLabel,
  samePreferences,
  withNeutral,
} from "@/features/accommodation/lib/preferences"

export type RoomProposalPreferencesProps = {
  /** The saved list, most important first. The form starts on it. */
  preferences: SoftPreferenceItem[]
  /** The id of "Přání". */
  wishes: string
  /** The soft attributes that can be ranked; never the hard attribute. */
  attributes: EventAttribute[]
  /** A failed save: which list still applies, already worded. */
  saveError?: string
  /** Router link to the event's registration questions. */
  manageQuestionsAction?: ReactNode
  onSave?: (preferences: SoftPreferenceItem[]) => void
  isSaving?: boolean
}

const handleId = (id: string) => `preference-${id}-handle`

// The organizer picks and ranks the soft preferences of the room proposal;
// each one outranks every one below it. A soft attribute has neutral answers
// that never count; a missing answer is always neutral.
export function RoomProposalPreferences({
  preferences,
  wishes,
  attributes,
  saveError,
  manageQuestionsAction,
  onSave,
  isSaving = false,
}: RoomProposalPreferencesProps) {
  const labels = attributeLabels(attributes)
  const [items, setItems] = useState(preferences)
  const labelOf = (item: SoftPreferenceItem) => preferenceLabel(item.id, wishes, labels)
  const sortable = useSortableList({
    items,
    onChange: setItems,
    getId: (item) => item.id,
    handleId,
    messages: {
      position: (item, index, total) => `${labelOf(item)}, pozice ${index + 1} z ${total}.`,
      started: (item, index, total) =>
        `${labelOf(item)} je na pozici ${index + 1} z ${total}. Přesuňte šipkami, položte mezerníkem nebo zrušte klávesou Escape.`,
      cancelled: (item) => `Přesun ${labelOf(item)} zrušen.`,
    },
  })

  const available = [
    ...(items.some((item) => item.id === wishes) ? [] : [wishes]),
    ...attributes
      .map((option) => option.attribute)
      .filter((attribute) => !items.some((item) => item.id === attribute)),
  ]
  const optionOf = (id: string) => attributes.find((option) => option.attribute === id)

  const addPreference = (id: string) => {
    if (!available.includes(id)) return
    const option = optionOf(id)
    setItems([...items, option ? { id, neutralValues: [...option.defaultNeutralValues] } : { id }])
  }

  return (
    <Card padding="none">
      <CardContent>
        <div className="space-y-3 py-4">
          <fieldset className="space-y-2">
            <FieldLegend className="mb-0">Pořadí preferencí</FieldLegend>
            <FieldDescription>
              Přetažením určete prioritu. Výše uvedené preference mají přednost.
            </FieldDescription>
            {items.length ? (
              <ol className="space-y-1.5">
                {items.map((item, index) => {
                  const state = sortable.itemState(item.id, index)
                  return (
                    <li
                      key={item.id}
                      {...sortable.itemProps(index)}
                      className={cn(
                        "rounded-md border border-border bg-muted/40 px-2 py-1.5",
                        state.isDragged && "opacity-50",
                        state.isInsertedBefore && "border-t-2 border-t-ring",
                        state.isInsertedAfter && "border-b-2 border-b-ring",
                      )}
                    >
                      <RankedPreference
                        item={item}
                        rank={index + 1}
                        label={labelOf(item)}
                        wishes={wishes}
                        attribute={optionOf(item.id)}
                        handleProps={sortable.handleProps(item.id)}
                        onNeutralChange={(value, isNeutral) =>
                          setItems(
                            items.map((other, i) =>
                              i === index ? withNeutral(other, value, isNeutral) : other,
                            ),
                          )
                        }
                        onRemove={() => setItems(items.filter((_, i) => i !== index))}
                      />
                    </li>
                  )
                })}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">Žádné preference nejsou přidané.</p>
            )}
          </fieldset>
          {available.length ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                >
                  <IconPlus />
                  Přidat preferenci
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {available.map((id) => (
                  <DropdownMenuItem
                    key={id}
                    onSelect={() => addPreference(id)}
                  >
                    {preferenceLabel(id, wishes, labels)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <p>Další preference můžete přidat z otázek v přihlášce.</p>
              {manageQuestionsAction}
            </div>
          )}
          <span
            className="sr-only"
            role="status"
            aria-live="polite"
          >
            {sortable.announcement}
          </span>
          {saveError ? (
            <FormError
              title="Preference se nepodařilo uložit"
              message={saveError}
            />
          ) : null}
          <div className="flex justify-end">
            <PendingButton
              isPending={isSaving}
              // Nothing to save until the list differs from the saved one.
              disabled={samePreferences(items, preferences)}
              onClick={() => onSave?.(items)}
            >
              Uložit preference
            </PendingButton>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
