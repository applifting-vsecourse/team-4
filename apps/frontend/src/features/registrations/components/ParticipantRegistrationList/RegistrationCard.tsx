import { IconArrowRight } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import { type ParticipantRegistration } from "@/features/registrations/api/participantRegistrationSchemas"
import { ParticipantPaymentSummary } from "@/features/registrations/components/ParticipantPaymentSummary/ParticipantPaymentSummary"
import { ParticipantTermList } from "@/features/registrations/components/ParticipantTermList"

import "@/features/registrations/components/participant-registration-list.css"

export function RegistrationCard({ registration }: { registration: ParticipantRegistration }) {
  return (
    <Card padding="compact">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <CardTitle>
            <h2 className="text-h4 wrap-break-word">{registration.event.name}</h2>
          </CardTitle>
          <Button
            variant="secondary"
            size="sm"
            asChild
          >
            <Link
              to={ROUTES.myRegistration}
              params={{ registrationId: registration.id }}
              aria-label={`Detail přihlášky ${registration.event.name}`}
            >
              Detail přihlášky
              <IconArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="@container">
        <div className="registration-card-grid grid gap-4">
          <ParticipantTermList
            terms={registration.terms}
            compact
          />
          <div className="min-w-0">
            <ParticipantPaymentSummary
              terms={registration.terms}
              selectedPriceMinor={registration.selectedPriceMinor}
              amountDueMinor={registration.amountDueMinor}
              paidMinor={registration.paidMinor}
              instructions={registration.paymentInstructions}
              presentation="registration-card"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
