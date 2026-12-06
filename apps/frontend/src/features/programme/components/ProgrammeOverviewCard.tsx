import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { czechCountForm, OverviewCard, OverviewMetric } from "@/components/OverviewCard"
import { Button } from "@/components/ui/button"

type ProgrammeOverviewCardProps = {
  organizationId: string
  eventId: string
  terms: { programmeItemCount: number }[]
}

// Přehled → Program: the terms that have nothing planned yet.
export function ProgrammeOverviewCard({
  organizationId,
  eventId,
  terms,
}: ProgrammeOverviewCardProps) {
  const empty = terms.filter((term) => term.programmeItemCount === 0).length
  const headline =
    terms.length === 0 ? (
      <span className="text-base leading-6 font-semibold">Akce zatím nemá žádný termín</span>
    ) : empty === 0 ? (
      <span className="text-base leading-6 font-semibold">
        Program připraven pro všechny termíny
      </span>
    ) : (
      <OverviewMetric
        value={empty}
        label={czechCountForm(empty, {
          one: "termín bez programu",
          few: "termíny bez programu",
          other: "termínů bez programu",
        })}
      />
    )

  return (
    <OverviewCard
      title="Program"
      headline={headline}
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
    />
  )
}
