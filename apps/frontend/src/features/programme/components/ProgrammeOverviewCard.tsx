import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { czechCountForm, OverviewCard } from "@/components/OverviewCard"
import { OverviewMetric } from "@/components/OverviewMetric"
import { Button } from "@/components/ui/button"

type ProgrammeOverviewCardProps = {
  organizationId: string
  eventId: string
  terms: { programmeItemCount: number }[]
}

// Přehled → Program: item counts come from the event response and cover every term.
export function ProgrammeOverviewCard({
  organizationId,
  eventId,
  terms,
}: ProgrammeOverviewCardProps) {
  const itemCount = terms.reduce((total, term) => total + term.programmeItemCount, 0)
  const termsWithProgramme = terms.filter((term) => term.programmeItemCount > 0).length

  return (
    <OverviewCard
      title="Program"
      headline={
        <OverviewMetric
          value={itemCount}
          label={czechCountForm(itemCount, {
            one: "bod programu",
            few: "body programu",
            other: "bodů programu",
          })}
        />
      }
      action={
        <Button
          asChild
          variant="secondary"
          size="sm"
        >
          <Link
            to={ROUTES.eventProgramme}
            params={{ organizationId, eventId }}
          >
            Zobrazit program
          </Link>
        </Button>
      }
    >
      <p className="text-muted-foreground">
        {terms.length === 0
          ? "Akce zatím nemá žádný termín."
          : `Termíny s programem: ${termsWithProgramme} z ${terms.length}.`}
      </p>
    </OverviewCard>
  )
}
