import type { ComponentProps } from "react"
import { IconGripVertical, IconX } from "@tabler/icons-react"

import { ActionTooltip } from "@/components/ActionTooltip"
import { Button } from "@/components/ui/button"

import type { EventAttribute } from "@/features/accommodation/api/evaluationSchemas"
import type { SoftPreferenceItem } from "@/features/accommodation/api/roomProposalSchemas"
import { AnswerSelectionDisclosure } from "@/features/accommodation/components/AnswerSelectionDisclosure"
import { PreferenceSourceBadge } from "@/features/accommodation/components/RoomProposalPreferencesSection/PreferenceSourceBadge"

type RankedPreferenceProps = {
  item: SoftPreferenceItem
  rank: number
  label: string
  wishes: string
  /** The question behind the item with its answers; none for "Přání". */
  attribute: EventAttribute | undefined
  /** From useSortableList: the drag handle's id, drag and keyboard handlers. */
  handleProps: ComponentProps<typeof Button>
  onNeutralChange: (value: string, isNeutral: boolean) => void
  onRemove: () => void
}

/** One row of the ranking: its handle, rank, source and ignored answers. */
export function RankedPreference({
  item,
  rank,
  label,
  wishes,
  attribute,
  handleProps,
  onNeutralChange,
  onRemove,
}: RankedPreferenceProps) {
  const neutralValues = item.neutralValues ?? []

  return (
    <div className="flex min-w-0 items-center gap-2">
      <div className="flex shrink-0 items-center gap-1 self-center">
        <ActionTooltip label="Přetažením změnit pořadí">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Přesunout ${label}`}
            className="cursor-grab active:cursor-grabbing"
            {...handleProps}
          >
            <IconGripVertical
              aria-hidden
              className="size-4 text-muted-foreground"
            />
          </Button>
        </ActionTooltip>
        <span className="w-5 self-center text-right text-sm text-muted-foreground tabular-nums">
          {rank}.
        </span>
      </div>
      <div className="min-w-0 flex-1 py-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <p className="min-w-0 font-medium break-words">{label}</p>
          <PreferenceSourceBadge
            id={item.id}
            wishes={wishes}
          />
        </div>
        {attribute ? (
          <div className="mt-0.5">
            <AnswerSelectionDisclosure
              id={`ignored-answers-${item.id}`}
              title="Ignorované odpovědi"
              summary={
                neutralValues.length
                  ? attribute.values
                      .filter(({ value }) => neutralValues.includes(value))
                      .map(({ label: valueLabel }) => valueLabel)
                      .join(" · ")
                  : "Žádné"
              }
              options={attribute.values}
              selectedValues={neutralValues}
              explanation="Vybrané odpovědi ani prázdné odpovědi neovlivní návrh."
              onSelectionChange={onNeutralChange}
            />
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 self-center">
        <ActionTooltip label="Odebrat preferenci">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Odebrat ${label}`}
            onClick={onRemove}
          >
            <IconX />
          </Button>
        </ActionTooltip>
      </div>
    </div>
  )
}
