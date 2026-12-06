import { IconBed, IconPencil, IconPlus, IconTrash } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { PageSection } from "@/components/PageSection"
import { StatCard } from "@/components/StatCard"
import { StatGrid } from "@/components/StatGrid"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

/** One room in one term. Unavailable rooms add no places to the term. */
export type RoomTermCapacity = {
  id: string
  label: string
  isAvailable: boolean
  beds: number
  extraBeds: number
  total: number
}

/** A term with the capacity its available rooms give it. */
export type TermCapacity = {
  id: string
  label: string
  /** Already formatted, e.g. "4.–17. 7. 2027". */
  dates: string
  beds: number
  extraBeds: number
  capacity: number
  confirmed: number
  rooms: RoomTermCapacity[]
}

type TermCapacityOverviewProps = {
  terms: TermCapacity[]
  organizationId: string
  eventId: string
  /** The term whose rooms are shown. */
  selectedTermId: string
  onAddRoom?: () => void
  onEditRoom?: (roomId: string) => void
  onDeleteRoom?: (roomId: string) => void
}

// Správa akce → Ubytování → Pokoje (F11-1): base beds, extra beds and their
// sum per room in the selected term. Every number is passed in; the actions
// only report what was asked for.
export function TermCapacityOverview({
  terms,
  organizationId,
  eventId,
  selectedTermId,
  onAddRoom,
  onEditRoom,
  onDeleteRoom,
}: TermCapacityOverviewProps) {
  const term = terms.find((item) => item.id === selectedTermId)

  if (terms.length === 0) {
    return (
      <PageSection title="Pokoje">
        <EmptyState
          icon={IconBed}
          title="Akce zatím nemá žádné termíny"
          description="Kapacita pokojů se nastavuje pro každý termín. Nejdřív přidejte termín v nastavení akce."
          action={
            <Button asChild>
              <Link
                to={ROUTES.eventSettings}
                params={{ organizationId, eventId }}
                hash="terms-heading"
              >
                Přidat termín
              </Link>
            </Button>
          }
        />
      </PageSection>
    )
  }

  if (!term) return null

  return (
    <PageSection
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span>Pokoje</span>
          <Badge variant="secondary">{term.dates}</Badge>
        </span>
      }
      actions={
        <Button
          variant="outline"
          onClick={onAddRoom}
        >
          <IconPlus />
          Přidat pokoj
        </Button>
      }
    >
      <div className="space-y-4">
        <section
          aria-label="Souhrn kapacity vybraného termínu"
          className="min-w-0"
        >
          <StatGrid maxColumns={4}>
            <StatCard
              label="Základní lůžka"
              value={term.beds}
              isZero={term.beds === 0}
            />
            <StatCard
              label="Přistýlky"
              value={term.extraBeds}
              isZero={term.extraBeds === 0}
            />
            <StatCard
              label="Kapacita termínu"
              value={term.capacity}
              isZero={term.capacity === 0}
            />
            <StatCard
              label="Potvrzení účastníci"
              value={term.confirmed}
              isZero={term.confirmed === 0}
            />
          </StatGrid>
        </section>

        <div>
          {term.rooms.length === 0 ? (
            <EmptyState
              icon={IconBed}
              title="Zatím žádné pokoje"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pokoj</TableHead>
                  <TableHead>Dostupnost</TableHead>
                  <TableHead className="text-right">Základní lůžka</TableHead>
                  <TableHead className="text-right">Přistýlky</TableHead>
                  <TableHead className="text-right">Celkem</TableHead>
                  <TableHead>
                    <span className="sr-only">Akce</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {term.rooms.map((room) => (
                  <TableRow key={room.id}>
                    <TableCell>
                      <span className="font-medium">{room.label}</span>
                    </TableCell>
                    <TableCell>
                      {room.isAvailable ? (
                        <Badge variant="success">Dostupný</Badge>
                      ) : (
                        <Badge variant="outline">Nedostupný</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {room.isAvailable ? room.beds : "–"}
                    </TableCell>
                    <TableCell className="text-right">
                      {room.isAvailable ? room.extraBeds : "–"}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="font-medium">{room.isAvailable ? room.total : "–"}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Upravit pokoj ${room.label}`}
                          onClick={() => onEditRoom?.(room.id)}
                        >
                          <IconPencil />
                          Upravit
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Odstranit pokoj ${room.label}`}
                          onClick={() => onDeleteRoom?.(room.id)}
                        >
                          <IconTrash />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={2}>Dostupná místa v termínu</TableCell>
                  <TableCell className="text-right">{term.beds}</TableCell>
                  <TableCell className="text-right">{term.extraBeds}</TableCell>
                  <TableCell className="text-right">{term.capacity}</TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
          )}
        </div>
      </div>
    </PageSection>
  )
}
