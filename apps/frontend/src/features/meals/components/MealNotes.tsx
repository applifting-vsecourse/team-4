import { IconChevronRight } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES, SECTIONS } from "@/app/routes"
import { PageSection } from "@/components/PageSection"
import { Card } from "@/components/ui/card"

import type { MealNote } from "@/features/meals/api/mealSchemas"

type MealNotesProps = { organizationId: string; eventId: string; notes: MealNote[] }

// Vlastní poznámky ke stravě with the participant. They are the participant's
// own words, so they are not counted as a diet, and they are not printed. Each
// line opens the registration at the diet.
export function MealNotes({ organizationId, eventId, notes }: MealNotesProps) {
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
    >
      <Card
        padding="none"
        className="overflow-hidden"
      >
        <ul className="divide-y divide-border">
          {notes.map((note) => (
            <li key={note.registrationId}>
              <Link
                to={ROUTES.registration}
                params={{ organizationId, eventId, registrationId: note.registrationId }}
                hash={SECTIONS.registrationDiet}
                className="flex items-center gap-3 px-6 py-4 text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
              >
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block font-medium">
                    {note.firstName} {note.lastName}
                  </span>
                  <span className="block wrap-break-word">{note.note}</span>
                </span>
                <IconChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </PageSection>
  )
}
