import {
  IconCalendarCog,
  IconListCheck,
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { ActionTooltip } from "@/components/ActionTooltip"
import { EmptyState } from "@/components/EmptyState"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CollapsibleSection } from "@/components/ui/collapsible-section"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatBeds } from "@/lib/beds"
import { formatCalendarRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type EventDetail } from "@/features/events/api/eventSchemas"
import { DeleteTermDialog } from "@/features/events/components/DeleteTermDialog"
import { TermDialog } from "@/features/events/components/TermDialog"

// "Bez položek", "1 položka", "4 položky", "8 položek".
function formatProgrammeItems(count: number) {
  if (count === 0) return "Bez položek"
  if (count === 1) return "1 položka"
  return count < 5 ? `${count} položky` : `${count} položek`
}

type TermsSectionProps = {
  organizationId: string
  event: EventDetail
}

// Terms of one event. A locked event shows its terms read-only.
export function TermsSection({ organizationId, event }: TermsSectionProps) {
  const canEdit = !event.isLocked

  const addButton = (
    <TermDialog
      organizationId={organizationId}
      eventId={event.id}
      allTerms={event.terms}
      trigger={
        <Button variant={event.terms.length === 0 ? "default" : "outline"}>
          <IconPlus />
          Přidat termín
        </Button>
      }
    />
  )

  return (
    <CollapsibleSection
      headingId="terms-heading"
      title="Termíny a ceny"
      alwaysOpen
      actions={canEdit ? addButton : null}
    >
      {event.terms.length === 0 ? (
        <EmptyState
          icon={IconCalendarCog}
          title="Zatím žádné termíny"
        />
      ) : (
        <Card className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Označení</TableHead>
                <TableHead>Termín</TableHead>
                <TableHead>Cena</TableHead>
                <TableHead>Kapacita</TableHead>
                <TableHead>Program</TableHead>
                <TableHead>
                  <span className="sr-only">Akce</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {event.terms.map((term) => (
                <TableRow key={term.id}>
                  <TableCell className="font-medium">{term.label}</TableCell>
                  <TableCell>{formatCalendarRange(term.startDate, term.endDate)}</TableCell>
                  <TableCell>{formatCzk(term.priceMinor)}</TableCell>
                  <TableCell>{formatBeds(term.capacity)}</TableCell>
                  <TableCell>{formatProgrammeItems(term.programmeItemCount)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Program termínu ${term.label}`}
                        asChild
                      >
                        <Link
                          to={ROUTES.eventProgramme}
                          params={{ organizationId, eventId: event.id }}
                          search={{ term: term.id }}
                        >
                          <IconListCheck />
                          Program
                        </Link>
                      </Button>
                      {canEdit ? (
                        <>
                          <TermDialog
                            organizationId={organizationId}
                            eventId={event.id}
                            term={term}
                            allTerms={event.terms}
                            trigger={
                              <ActionTooltip label="Upravit termín">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Upravit termín ${term.label}`}
                                >
                                  <IconPencil />
                                </Button>
                              </ActionTooltip>
                            }
                          />
                          <DeleteTermDialog
                            organizationId={organizationId}
                            eventId={event.id}
                            term={term}
                            trigger={
                              <ActionTooltip label="Odstranit termín">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Odstranit termín ${term.label}`}
                                >
                                  <IconTrash />
                                </Button>
                              </ActionTooltip>
                            }
                          />
                        </>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </CollapsibleSection>
  )
}
