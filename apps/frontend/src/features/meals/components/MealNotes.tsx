import { useQueries } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES, SECTIONS } from "@/app/routes"
import { PageSection } from "@/components/PageSection"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { mealRegistrationNeedsQueryOptions } from "@/features/meals/api/mealQueryOptions"
import type { MealNote } from "@/features/meals/api/mealSchemas"
import { categoryAbbreviation, categoryLabel } from "@/features/meals/lib/mealCategories"

type MealNotesProps = { organizationId: string; eventId: string; notes: MealNote[] }

// Free-text notes stay with each participant. The category comes from the
// existing registration detail, never from the note; each row opens that detail.
export function MealNotes({ organizationId, eventId, notes }: MealNotesProps) {
  const registrations = useQueries({
    queries: notes.map((note) =>
      mealRegistrationNeedsQueryOptions(organizationId, eventId, note.registrationId),
    ),
  })
  const participantCount = new Set(notes.map((note) => note.registrationId)).size
  const participantWord =
    participantCount === 1 ? "účastník" : participantCount <= 4 ? "účastníci" : "účastníků"
  const verb = participantCount >= 2 && participantCount <= 4 ? "mají" : "má"
  const countLabel =
    participantCount === 1
      ? `1 ${participantWord} ${verb} dietní poznámku`
      : `${participantCount} ${participantWord} ${verb} dietní poznámku`

  return (
    <PageSection
      title="Poznámky ke stravě"
      description={countLabel}
      className="space-y-2"
    >
      <Table className="w-full table-fixed">
        <TableHeader>
          <TableRow variant="static">
            <TableHead
              scope="col"
              className="w-2/5 md:w-1/4"
            >
              Účastník
            </TableHead>
            <TableHead
              scope="col"
              className="w-1/4 md:w-1/5"
            >
              Strava
            </TableHead>
            <TableHead scope="col">Poznámka</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {notes.map((note, index) => {
            const needs = registrations[index]?.data
            const diets = needs?.hasNoDietRestriction ? [] : (needs?.diet ?? [])
            const category = { diets }
            const label = needs ? categoryLabel(category) : undefined

            return (
              <TableRow key={note.registrationId}>
                <TableCell className="relative whitespace-normal">
                  <Link
                    to={ROUTES.registration}
                    params={{
                      organizationId,
                      eventId,
                      registrationId: note.registrationId,
                    }}
                    hash={SECTIONS.registrationDiet}
                    className="block font-medium wrap-break-word after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                  >
                    {note.firstName} {note.lastName}
                  </Link>
                </TableCell>
                <TableCell className="relative whitespace-normal">
                  {label ? (
                    <abbr
                      title={label}
                      aria-label={label}
                      className="font-medium no-underline"
                    >
                      {categoryAbbreviation(category)}
                    </abbr>
                  ) : registrations[index]?.isError ? (
                    <span
                      className="text-destructive"
                      title="Stravu se nepodařilo načíst"
                    >
                      Nenačteno
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Načítání</span>
                  )}
                  <Link
                    to={ROUTES.registration}
                    params={{
                      organizationId,
                      eventId,
                      registrationId: note.registrationId,
                    }}
                    hash={SECTIONS.registrationDiet}
                    aria-hidden="true"
                    tabIndex={-1}
                    className="absolute inset-0"
                  />
                </TableCell>
                <TableCell className="relative whitespace-normal">
                  <span className="wrap-break-word">{note.note}</span>
                  <Link
                    to={ROUTES.registration}
                    params={{
                      organizationId,
                      eventId,
                      registrationId: note.registrationId,
                    }}
                    hash={SECTIONS.registrationDiet}
                    aria-hidden="true"
                    tabIndex={-1}
                    className="absolute inset-0"
                  />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </PageSection>
  )
}
