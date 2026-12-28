import { SECTIONS } from "@/app/routes"
import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { Card, CardContent } from "@/components/ui/card"

import { type ParticipantRegistrationDetail } from "@/features/registrations/api/participantRegistrationSchemas"
import { answeredQuestionsOf } from "@/features/registrations/components/ParticipantRegistrationDetail/lib/participantRegistrationView"
import { QuestionAnswersList } from "@/features/registrations/components/QuestionAnswersList"
import { RegistrationNeedsList } from "@/features/registrations/components/RegistrationNeedsList/RegistrationNeedsList"
import { RoommateWishesCard } from "@/features/registrations/components/RoommateWishesCard/RoommateWishesCard"
import { genderText } from "@/features/registrations/lib/gender"

type DetailsTabProps = {
  registrationId: string
  registration: ParticipantRegistrationDetail
  hasConfirmedTerm: boolean
}

/** What the participant filled in: contact, needs, answers and roommate wishes. */
export function DetailsTab({ registrationId, registration, hasConfirmedTerm }: DetailsTabProps) {
  const { contact } = registration
  return (
    <Card padding="compact">
      <CardContent className="md:my-2">
        <div className="-mx-2 space-y-4 md:mx-0 md:space-y-6">
          <section className="space-y-3">
            <h2 className="text-h4">Osobní a kontaktní údaje</h2>
            <DefinitionList layout="grid">
              <DefinitionRow label="Jméno">{contact.firstName}</DefinitionRow>
              <DefinitionRow label="Příjmení">{contact.lastName}</DefinitionRow>
              <DefinitionRow label="E-mail">{contact.email}</DefinitionRow>
              <DefinitionRow label="Telefon">{contact.phone}</DefinitionRow>
              <DefinitionRow label="Pohlaví pro ubytování">
                <div className="space-y-1">
                  <p>{genderText(contact.gender)}</p>
                  {contact.genderOther ? (
                    <p className="wrap-break-word">{contact.genderOther}</p>
                  ) : null}
                </div>
              </DefinitionRow>
            </DefinitionList>
          </section>

          <section className="space-y-3">
            <h2 className="text-h4">Doprava, strava a zdraví</h2>
            <RegistrationNeedsList
              values={registration.needs}
              layout="grid"
            />
          </section>

          {registration.questions.length > 0 ? (
            <section
              id={SECTIONS.registrationQuestions}
              className="space-y-3"
            >
              <h2 className="text-h4">Odpovědi na otázky pořadatele</h2>
              <QuestionAnswersList
                layout="stacked"
                answers={answeredQuestionsOf(registration)}
              />
            </section>
          ) : null}

          {!registration.isCancelled ? (
            hasConfirmedTerm ? (
              <RoommateWishesCard
                registrationId={registrationId}
                isReadOnly
                headingWeight="normal"
              />
            ) : (
              <section className="space-y-2">
                <h2 className="text-h4">Přání na spolubydlící</h2>
                <p className="text-sm text-muted-foreground">
                  Spolubydlící si můžete vybrat po potvrzení účasti.
                </p>
              </section>
            )
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
