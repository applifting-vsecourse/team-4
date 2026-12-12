import type { ReactNode } from "react"

import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { Notice } from "@/components/Notice"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import { type GenderAnswer } from "@/features/registrations/api/registrationSchemas"
import { genderText } from "@/features/registrations/lib/gender"

type AccommodationCardProps = {
  answer: GenderAnswer
  /** Organizer only: the answer does not decide the accommodation. */
  isManualAccommodation?: boolean
  /** Render as a subsection inside a larger registration overview card. */
  isSection?: boolean
  /** Beside the answer when the card is wide enough, e.g. the organizer's roommate wishes. */
  beside?: ReactNode
  /** Below the answer, e.g. the organizer's determination of the accommodation. */
  extra?: ReactNode
}

// Detail přihlášky (participant and organizer): the stored gender answer
// for accommodation and the own words for "Jiná odpověď". No answer reads
// "Neuvedeno", apart from "Nechci uvést".
export function AccommodationCard({
  answer,
  isManualAccommodation = false,
  isSection = false,
  beside,
  extra,
}: AccommodationCardProps) {
  const answerList = (
    <DefinitionList layout="stacked">
      <DefinitionRow label="Pohlaví pro ubytování">{genderText(answer.gender)}</DefinitionRow>
      {answer.genderOther ? (
        <DefinitionRow label="Vlastní odpověď">{answer.genderOther}</DefinitionRow>
      ) : null}
    </DefinitionList>
  )
  const content = (
    <div className="space-y-4">
      {beside ? (
        // Short values side by side on a wide card, as `DefinitionList layout="grid"`.
        <div className="@container">
          <div className="grid gap-x-8 gap-y-4 @lg:grid-cols-2">
            {answerList}
            <div className="min-w-0">{beside}</div>
          </div>
        </div>
      ) : (
        answerList
      )}
      {extra}
      {isManualAccommodation ? (
        <Notice
          tone="warning"
          title="Ubytování je potřeba určit ručně"
        />
      ) : null}
    </div>
  )

  if (isSection) {
    return (
      <section
        aria-label="Ubytování"
        className="border-t border-border pt-6"
      >
        <h3 className="mb-3 text-sm font-semibold">Ubytování</h3>
        {content}
      </section>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ubytování</CardTitle>
      </CardHeader>
      <CardContent>{content}</CardContent>
    </Card>
  )
}
