import { type ReactNode } from "react"
import { IconCalendar, IconChevronDown, IconPencil } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import { ProgrammeItemContent } from "@/features/programme/components/ProgrammeDaySection/ProgrammeItemContent"
import type { ProgrammeItem } from "@/features/programme/components/ProgrammeDaySection/ProgrammeItemContent"

export type ProgrammeDay = {
  id: string
  /** Formatted day, e.g. "Pátek 6. 11. 2026". */
  label: string
  items: ProgrammeItem[]
}

/** "0 položek", "1 položka", "4 položky", "8 položek". */
function formatItemCount(count: number) {
  if (count === 1) return "1 položka"
  return count > 1 && count < 5 ? `${count} položky` : `${count} položek`
}

/** Day header, collapsible item list and surfaces shared by both audiences. */
export function ProgrammeDaySection({
  day,
  isOpen,
  onOpenChange,
  addAction,
  onEdit,
  emptyMessage,
  isStacked = false,
}: {
  day: ProgrammeDay
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  addAction?: ReactNode
  onEdit?: (itemId: string) => void
  emptyMessage?: string
  /** Items are laid out for a narrow day card (organizer calendar on several columns). */
  isStacked?: boolean
}) {
  return (
    <li className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
      <Collapsible
        open={isOpen}
        onOpenChange={onOpenChange}
      >
        <div className="flex min-w-0 items-center gap-2 bg-muted p-2 sm:gap-3 sm:px-4">
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className="group h-auto min-h-10 min-w-0 flex-1 justify-start text-left whitespace-normal"
            >
              <IconChevronDown
                aria-hidden
                className="shrink-0 transition-transform group-data-[state=closed]:-rotate-90 motion-reduce:transition-none"
              />
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-semibold">{day.label}</span>
                <span className="text-sm font-normal text-muted-foreground">
                  {formatItemCount(day.items.length)}
                </span>
              </span>
            </Button>
          </CollapsibleTrigger>
          {addAction ? <div className="shrink-0">{addAction}</div> : null}
        </div>
        <CollapsibleContent>
          {day.items.length > 0 ? (
            <ul className="divide-y divide-border bg-card">
              {day.items.map((item) => (
                <li
                  key={item.id}
                  className="min-w-0 px-3 py-3 sm:px-4"
                >
                  {onEdit ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-auto w-full min-w-0 justify-start text-left whitespace-normal"
                      onClick={() => onEdit(item.id)}
                    >
                      <ProgrammeItemContent
                        item={item}
                        isStacked={isStacked}
                        action={
                          <>
                            <IconPencil aria-hidden />
                            Upravit
                          </>
                        }
                      />
                    </Button>
                  ) : (
                    <ProgrammeItemContent
                      item={item}
                      isStacked={isStacked}
                    />
                  )}
                </li>
              ))}
            </ul>
          ) : emptyMessage ? (
            <div className="flex items-center gap-2 border-t border-border bg-card px-4 py-3 text-sm text-muted-foreground">
              <IconCalendar
                aria-hidden
                className="size-4 shrink-0"
              />
              <p>{emptyMessage}</p>
            </div>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
    </li>
  )
}
