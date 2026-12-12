import { SECTIONS } from "@/app/routes"
import { Notice } from "@/components/Notice"
import { ParticipationBadge } from "@/components/ParticipationBadge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"

import { type FormTerm } from "@/features/registrations/components/RegistrationChangeForm"
import { type ChangeCopy } from "@/features/registrations/lib/changeCopy"
import { CHANGE_PART_CLASS } from "@/features/registrations/lib/changeForm"

type ChangeTermsCardProps = {
  terms: FormTerm[]
  /** The ticked terms. */
  selected: string[]
  onToggle: (termId: string, isSelected: boolean) => void
  copy: ChangeCopy
}

// Held terms are preselected: unticking one cancels it, ticking another adds it.
export function ChangeTermsCard({ terms, selected, onToggle, copy }: ChangeTermsCardProps) {
  const isEveryTermHeld = terms.every((term) => term.status !== null)
  // What the selection does, shown as soon as it differs from the held terms; a
  // registration already without terms has nothing left to cancel.
  const isEverythingRemoved = selected.length === 0 && terms.some((term) => term.status !== null)

  return (
    <Card
      id={SECTIONS.changeTerms}
      className={CHANGE_PART_CLASS}
    >
      <CardHeader>
        <CardTitle>Termíny</CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          {terms.map((term) => {
            const isAdded = term.status === null && selected.includes(term.id)
            const isRemoved = term.status !== null && !selected.includes(term.id)
            const isChangeNoticeVisible = isAdded || (isRemoved && !isEverythingRemoved)

            return (
              <div
                key={term.id}
                className="relative rounded-xl bg-muted px-3 py-2 has-data-[state=checked]:bg-accent"
              >
                <Field orientation="horizontal">
                  <Checkbox
                    id={`term-${term.id}`}
                    className="relative z-10"
                    defaultChecked={term.status !== null}
                    onCheckedChange={(checked) => onToggle(term.id, checked === true)}
                  />
                  <FieldLabel
                    htmlFor={`term-${term.id}`}
                    className="min-w-0 flex-1 after:absolute after:inset-0"
                  >
                    <span className="flex flex-col gap-1">
                      <span>{term.label}</span>
                      <span className="font-normal text-muted-foreground">{term.details}</span>
                    </span>
                  </FieldLabel>
                  {term.status ? (
                    <span className="relative z-10">
                      <ParticipationBadge status={term.status} />
                    </span>
                  ) : null}
                </Field>
                {isChangeNoticeVisible ? (
                  <div className="pt-3">
                    {isAdded ? (
                      <Notice
                        tone="info"
                        role="status"
                        title={`Přidání termínu ${term.label}`}
                      >
                        {copy.addedTerm}
                      </Notice>
                    ) : (
                      <Notice
                        tone="info"
                        role="status"
                        title={`Odhlášení z termínu ${term.label}`}
                      >
                        {copy.removedTerm}
                      </Notice>
                    )}
                  </div>
                ) : null}
              </div>
            )
          })}
        </FieldGroup>
        {isEverythingRemoved ? (
          <div className="mt-4">
            <Notice
              tone="warning"
              role="status"
              title="Odhlášení ze všech termínů"
            >
              {copy.removedAll}
            </Notice>
          </div>
        ) : null}
        {isEveryTermHeld ? (
          <p className="mt-6 text-sm text-muted-foreground">{copy.everyTermHeld}</p>
        ) : null}
      </CardContent>
    </Card>
  )
}
