import { IconPlus, IconX } from "@tabler/icons-react"

import { ActionTooltip } from "@/components/ActionTooltip"
import { Button } from "@/components/ui/button"
import { FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

import {
  MAX_OPTIONS,
  MIN_OPTIONS,
  type ManagedQuestion,
} from "@/features/registrations/api/questionSchemas"
import { newKey, type Draft, type DraftOption } from "@/features/registrations/lib/questionDrafts"

type QuestionOptionsEditorProps = {
  draft: Draft
  /** The saved question, if any: its chosen options and use stay protected. */
  saved: ManagedQuestion | undefined
  /** The option field that stops the save, when it is in this question. */
  invalidOption: { optionKey?: string; message: string } | null
  onChange: (options: DraftOption[]) => void
}

const placeholderOf = (index: number) =>
  index === 0 ? "Např. Začátečník" : index === 1 ? "Např. Pokročilý" : "Zadejte odpověď"

/** The answers of one question: edit, add and remove those nobody depends on. */
export function QuestionOptionsEditor({
  draft,
  saved,
  invalidOption,
  onChange,
}: QuestionOptionsEditorProps) {
  const errorId = `question-${draft.key}-option-error`

  return (
    <FieldSet spacing="compact">
      <FieldLegend
        variant="label"
        className="mb-0 flex items-baseline"
      >
        Možnosti odpovědi
        <span className="ml-2 text-xs text-muted-foreground">
          {MIN_OPTIONS}–{MAX_OPTIONS} možností
        </span>
      </FieldLegend>
      <div className="space-y-2">
        <ul className="space-y-1.5">
          {draft.options.map((option, index) => {
            const isChosen =
              saved?.options.find((item) => item.id === option.id)?.isChosen ?? false
            const canRemove = !saved?.usedBy && !isChosen && draft.options.length > MIN_OPTIONS
            const isInvalid = invalidOption?.optionKey === option.key
            return (
              <li
                key={option.key}
                className="flex items-center gap-2"
              >
                <div className="w-24 shrink-0">
                  <FieldLabel htmlFor={`option-${option.key}`}>Možnost {index + 1}</FieldLabel>
                </div>
                <Input
                  id={`option-${option.key}`}
                  value={option.label}
                  maxLength={100}
                  placeholder={placeholderOf(index)}
                  aria-invalid={isInvalid ? true : undefined}
                  aria-describedby={isInvalid ? errorId : undefined}
                  onChange={(event) =>
                    onChange(
                      draft.options.map((item) =>
                        item.key === option.key ? { ...item, label: event.target.value } : item,
                      ),
                    )
                  }
                />
                {isChosen ? (
                  <span className="shrink-0 text-xs text-muted-foreground">Zvolená</span>
                ) : null}
                <ActionTooltip label="Odebrat možnost">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Odebrat možnost ${index + 1}`}
                    disabled={!canRemove}
                    onClick={() =>
                      onChange(draft.options.filter((item) => item.key !== option.key))
                    }
                  >
                    <IconX />
                  </Button>
                </ActionTooltip>
              </li>
            )
          })}
        </ul>
        {invalidOption ? <FieldError id={errorId}>{invalidOption.message}</FieldError> : null}
        {draft.options.length < MAX_OPTIONS ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => onChange([...draft.options, { key: newKey(), label: "" }])}
          >
            <IconPlus />
            Přidat možnost
          </Button>
        ) : null}
      </div>
    </FieldSet>
  )
}
