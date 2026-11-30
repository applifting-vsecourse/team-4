import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { OverviewCard } from "@/components/OverviewCard"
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

  return (
    <OverviewCard
      title="Program"
      headline={empty}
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
          : empty === 0
            ? "Každý termín má naplánované položky."
            : `z ${terms.length} termínů bez naplánovaných položek.`}
      </p>
    </OverviewCard>
  )
}
