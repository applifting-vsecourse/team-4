import type { ComponentProps } from "react"
import { IconChevronDown, IconGripVertical, IconX } from "@tabler/icons-react"

import { ActionTooltip } from "@/components/ActionTooltip"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

import type { ManagedQuestion } from "@/features/registrations/api/questionSchemas"
import { QuestionOptionsEditor } from "@/features/registrations/components/RegistrationQuestionsSection/QuestionOptionsEditor"
import {
  draftName,
  keptBecause,
  optionsCount,
  type Draft,
  type InvalidField,
} from "@/features/registrations/lib/questionDrafts"

type QuestionEditorProps = {
  draft: Draft
  /** The saved question, if any: what protects it from removal. */
  saved: ManagedQuestion | undefined
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** The field that stops the save, when it is in this question. */
  invalid: InvalidField | null
  /** From useSortableList: the drag handle's id, drag and keyboard handlers. */
  handleProps: ComponentProps<typeof Button>
  onChange: (change: (draft: Draft) => Draft) => void
  onRemove: () => void
}

/** One question: a collapsed header to move, open or remove it, and its fields. */
export function QuestionEditor({
  draft,
  saved,
  isOpen,
  onOpenChange,
  invalid,
  handleProps,
  onChange,
  onRemove,
}: QuestionEditorProps) {
  const kept = keptBecause(saved)
  const isSplittingRooms = saved?.usedBy === "hard"
  const name = draftName(draft)
  const isLabelInvalid = invalid?.field === "label"
  const labelErrorId = `question-${draft.key}-error`

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <div className="flex min-w-0 items-center gap-1.5 px-1.5 py-1.5">
        <ActionTooltip label="Přetažením změnit pořadí">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`Přesunout ${name}`}
            className="cursor-grab active:cursor-grabbing"
            {...handleProps}
          >
            <IconGripVertical
              aria-hidden
              className="size-4 text-muted-foreground"
            />
          </Button>
        </ActionTooltip>
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className="h-auto min-h-9 min-w-0 flex-1 justify-start text-left"
          >
            <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {optionsCount(draft.options.length)}
            </span>
            {draft.isRequired || isSplittingRooms ? (
              <Badge variant="secondary">Povinná</Badge>
            ) : null}
            <IconChevronDown
              aria-hidden
              className={cn("size-4 shrink-0 transition-transform", isOpen && "rotate-180")}
            />
          </Button>
        </CollapsibleTrigger>
        <ActionTooltip label="Odebrat otázku">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`Odebrat ${name}`}
            disabled={kept !== null}
            onClick={onRemove}
          >
            <IconX />
          </Button>
        </ActionTooltip>
      </div>
      <CollapsibleContent>
        <div className="space-y-3 border-t border-border px-3 pt-2.5 pb-3">
          <Field data-invalid={isLabelInvalid ? true : undefined}>
            <FieldLabel htmlFor={`question-${draft.key}`}>Znění otázky</FieldLabel>
            <Input
              id={`question-${draft.key}`}
              value={draft.label}
              maxLength={200}
              placeholder="Např. Jaké máte zkušenosti s turistikou?"
              aria-invalid={isLabelInvalid ? true : undefined}
              aria-describedby={isLabelInvalid ? labelErrorId : undefined}
              onChange={(event) =>
                onChange((question) => ({ ...question, label: event.target.value }))
              }
            />
            {isLabelInvalid ? <FieldError id={labelErrorId}>{invalid.message}</FieldError> : null}
          </Field>
          {kept ? <p className="text-xs text-muted-foreground">{kept}</p> : null}
          <Field orientation="horizontal">
            <Checkbox
              id={`required-${draft.key}`}
              checked={draft.isRequired || isSplittingRooms}
              disabled={isSplittingRooms}
              aria-describedby={isSplittingRooms ? `required-${draft.key}-reason` : undefined}
              onCheckedChange={(checked) =>
                onChange((question) => ({ ...question, isRequired: checked === true }))
              }
            />
            <FieldContent>
              <FieldLabel htmlFor={`required-${draft.key}`}>Povinná odpověď</FieldLabel>
              {isSplittingRooms ? (
                <FieldDescription id={`required-${draft.key}-reason`}>
                  Povinná, dokud se podle ní dělí pokoje.
                </FieldDescription>
              ) : null}
            </FieldContent>
          </Field>
          <QuestionOptionsEditor
            draft={draft}
            saved={saved}
            invalidOption={invalid?.field === "option" ? invalid : null}
            onChange={(options) => onChange((question) => ({ ...question, options }))}
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
