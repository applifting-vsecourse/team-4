import { useEffect, useRef, useState } from "react"
import { IconListCheck, IconPlus } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { FormError } from "@/components/FormError"
import { PendingButton } from "@/components/PendingButton"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useSortableList } from "@/hooks/useSortableList"
import { cn } from "@/lib/utils"

import {
  MAX_QUESTIONS,
  type ManagedQuestion,
  type QuestionDraft,
} from "@/features/registrations/api/questionSchemas"
import { QuestionEditor } from "@/features/registrations/components/RegistrationQuestionsSection/QuestionEditor"
import {
  blankQuestion,
  draftName,
  toDrafts,
  toSaved,
  validateDrafts,
  type Draft,
  type InvalidField,
} from "@/features/registrations/lib/questionDrafts"

export type RegistrationQuestionsSettingsProps = {
  /** The saved questions in form order; the form starts on them. */
  questions: ManagedQuestion[]
  /** A failed save, already worded; the edits stay in the form. */
  saveError?: string
  onSave?: (questions: QuestionDraft[]) => void
  isSaving?: boolean
}

/** The field to focus once its question is open: its text, or one of its options. */
type FocusTarget = { questionKey: string; optionKey?: string }

const handleId = (key: string) => `question-move-${key}`

/** The event's own categorical questions of the registration form, edited and saved together. */
export function RegistrationQuestionsSettings({
  questions,
  saveError,
  onSave,
  isSaving = false,
}: RegistrationQuestionsSettingsProps) {
  const [drafts, setDrafts] = useState(() => toDrafts(questions))
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [invalid, setInvalid] = useState<InvalidField | null>(null)
  const pendingFocus = useRef<FocusTarget | null>(null)
  const isUnchanged =
    JSON.stringify(toSaved(drafts)) === JSON.stringify(toSaved(toDrafts(questions)))
  const sortable = useSortableList({
    items: drafts,
    onChange: setDrafts,
    getId: (draft) => draft.key,
    handleId,
    messages: {
      position: (draft, index, total) => `${draftName(draft)}, pozice ${index + 1} z ${total}.`,
      started: (_, index, total) =>
        `Otázka na pozici ${index + 1} z ${total}. Přesuňte šipkami, potvrďte mezerníkem nebo zrušte klávesou Escape.`,
      cancelled: () => "Přesun otázky zrušen.",
    },
  })

  // The field exists only once the render that opens its question is done.
  useEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    const field = document.getElementById(
      target.optionKey ? `option-${target.optionKey}` : `question-${target.questionKey}`,
    )
    if (!field) return
    field.focus()
    pendingFocus.current = null
  })

  const update = (key: string, change: (draft: Draft) => Draft) => {
    setDrafts((current) => current.map((draft) => (draft.key === key ? change(draft) : draft)))
    if (invalid?.questionKey === key) setInvalid(null)
  }
  const openAndFocus = (target: FocusTarget) => {
    pendingFocus.current = target
    setExpandedKey(target.questionKey)
  }
  const addQuestion = () => {
    const question = blankQuestion()
    setDrafts((current) => [...current, question])
    setInvalid(null)
    openAndFocus({ questionKey: question.key })
  }
  const remove = (key: string) => {
    setDrafts((current) => current.filter((item) => item.key !== key))
    if (expandedKey === key) setExpandedKey(null)
  }
  const save = () => {
    const failure = validateDrafts(drafts)
    setInvalid(failure)
    if (!failure) {
      onSave?.(toSaved(drafts))
      return
    }
    openAndFocus({
      questionKey: failure.questionKey,
      ...(failure.optionKey ? { optionKey: failure.optionKey } : {}),
    })
  }

  return (
    <Card>
      <CardContent>
        <div className="space-y-3">
          {drafts.length === 0 ? (
            <EmptyState
              icon={IconListCheck}
              title="Akce nemá vlastní otázky"
              description="Formulář se ptá jen na základní údaje a pohlaví."
            />
          ) : (
            <ol className="space-y-2">
              {drafts.map((draft, index) => {
                const state = sortable.itemState(draft.key, index)
                return (
                  <li
                    key={draft.key}
                    {...sortable.itemProps(index)}
                    className={cn(
                      "rounded-md border border-border bg-muted/30",
                      state.isDragged && "opacity-50",
                      state.isInsertedBefore && "border-t-2 border-t-ring",
                      state.isInsertedAfter && "border-b-2 border-b-ring",
                    )}
                  >
                    <QuestionEditor
                      draft={draft}
                      saved={questions.find((question) => question.id === draft.id)}
                      isOpen={expandedKey === draft.key}
                      onOpenChange={(isOpen) => setExpandedKey(isOpen ? draft.key : null)}
                      invalid={invalid?.questionKey === draft.key ? invalid : null}
                      handleProps={sortable.handleProps(draft.key)}
                      onChange={(change) => update(draft.key, change)}
                      onRemove={() => remove(draft.key)}
                    />
                  </li>
                )
              })}
            </ol>
          )}
          {drafts.length < MAX_QUESTIONS ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addQuestion}
            >
              <IconPlus />
              Přidat otázku
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">
              Akce může mít nejvýš {MAX_QUESTIONS} vlastních otázek.
            </p>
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
              title="Otázky se nepodařilo uložit"
              message={saveError}
            />
          ) : null}
          {invalid ? (
            <FormError
              title="Otázky obsahují chybu"
              message="Zkontrolujte označené pole."
            />
          ) : null}
          <div className="flex justify-end">
            <PendingButton
              isPending={isSaving}
              disabled={isUnchanged}
              onClick={save}
            >
              Uložit otázky
            </PendingButton>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
