import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCalendarRange } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { participantRegistrationQueryOptions } from "@/features/registrations/api/participantRegistrationQueryOptions"
import { AccommodationCard } from "@/features/registrations/components/AccommodationCard"
import { HealthNoteCard } from "@/features/registrations/components/HealthNoteCard"
import { RegistrationEditor } from "@/features/registrations/components/RegistrationEditor"
import { RegistrationTermStates } from "@/features/registrations/components/RegistrationTermStates"
import { RoommateWishesCard } from "@/features/registrations/components/RoommateWishesCard"
import {
  isRegistrationUnavailable,
  isSessionRefused,
} from "@/features/registrations/lib/sessionExpired"

type ParticipantRegistrationEditProps = {
  registrationId: string
  sessionEnded: React.ReactNode
  /** Leaves the form: after a change, a request or "Zrušit". */
  onLeave: () => void
}

// Moje přihlášky → Detail přihlášky → Úprava přihlášky (F35-2a): personal and
// contact data in the scope of the registration form (not the e-mail), one
// list of the event's terms to add or cancel terms (F35-2c), and transport,
// diet and health (F63). While a request waits, only health can change (#561).
export function ParticipantRegistrationEdit({
  registrationId,
  sessionEnded,
  onLeave,
}: ParticipantRegistrationEditProps) {
  const query = useQuery(participantRegistrationQueryOptions(registrationId))
  const { data } = query
  // An asked-for reload starts the form again; a background one keeps the edits.
  const [reloads, setReloads] = useState(0)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [isLeaveWarningOpen, setIsLeaveWarningOpen] = useState(false)

  if (query.isError && isSessionRefused(query.error)) return sessionEnded
  if (query.isError && isRegistrationUnavailable(query.error)) {
    return (
      <RecordUnavailable
        action={
          <Button
            variant="outline"
            asChild
          >
            <Link to={ROUTES.myRegistrations}>Zpět na moje přihlášky</Link>
          </Button>
        }
      />
    )
  }

  return (
    <section className="space-y-6">
      <BackLink
        to={ROUTES.myRegistration}
        params={{ registrationId }}
        onClick={(event) => {
          if (hasUnsavedChanges) {
            event.preventDefault()
            setIsLeaveWarningOpen(true)
          }
        }}
      >
        Detail přihlášky
      </BackLink>

      {query.isError ? (
        <LoadError
          shownFrom={data ? query.dataUpdatedAt : undefined}
          isRetrying={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : null}

      {data ? (
        <>
          <PageHeader
            title="Upravit přihlášku"
            description={data.event.name}
          />
          {data.canChange ? (
            // Only an asked-for reload starts a fresh form: the version changes
            // when the save refetches the detail, and a remount would drop its success.
            <RegistrationEditor
              key={reloads}
              target={{ kind: "own", registrationId }}
              registration={data}
              accommodationContent={(draft) =>
                data.terms.some((term) => term.status === "confirmed") ? (
                  <RoommateWishesSection
                    registrationId={registrationId}
                    isInsideChange
                    {...draft}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Spolubydlící si můžete vybrat po potvrzení účasti.
                  </p>
                )
              }
              onReload={() => void query.refetch().then(() => setReloads((n) => n + 1))}
              onDirtyChange={setHasUnsavedChanges}
              onLeave={(result) => {
                if (!result && hasUnsavedChanges) {
                  setIsLeaveWarningOpen(true)
                  return
                }
                onLeave()
              }}
            />
          ) : data.isCancelled ? (
            <Notice
              tone="info"
              title="Přihláška je odhlášená, úpravy nejsou dostupné."
            />
          ) : (
            <div className="space-y-6">
              <Notice
                tone="info"
                title="Žádost o změnu čeká na schválení organizátora. Dokud není vyřízená, lze měnit jen zdravotní omezení."
              />
              <HealthNoteCard
                registrationId={registrationId}
                needs={data.needs}
              />
              <Card>
                <CardHeader>
                  <CardTitle>Termíny</CardTitle>
                </CardHeader>
                <CardContent>
                  <RegistrationTermStates
                    terms={data.terms.map((term) => ({
                      id: term.termId,
                      label: term.label,
                      details: `${formatCalendarRange(term.startDate, term.endDate)} · ${formatCzk(term.priceMinor)}`,
                      state: term.status,
                    }))}
                  />
                </CardContent>
              </Card>
              <AccommodationCard
                answer={data.contact}
                extra={
                  data.terms.some((term) => term.status === "confirmed") ? (
                    <RoommateWishesSection
                      registrationId={registrationId}
                      isInsideChange
                      expectedVersion={data.version}
                      onReload={() => void query.refetch()}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Spolubydlící si můžete vybrat po potvrzení účasti.
                    </p>
                  )
                }
              />
            </div>
          )}
        </>
      ) : query.isPending ? (
        <LoadingBlock
          label="Načítání přihlášky"
          className="space-y-4"
        >
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-48 w-full" />
        </LoadingBlock>
      ) : null}
      <Dialog
        open={isLeaveWarningOpen}
        onOpenChange={setIsLeaveWarningOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Změny ještě nejsou uložené</DialogTitle>
            <DialogDescription>Chcete přesto odejít z úpravy přihlášky?</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsLeaveWarningOpen(false)}
            >
              Zůstat v úpravách
            </Button>
            <Button
              type="button"
              onClick={onLeave}
            >
              Odejít bez uložení
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

function RoommateWishesSection({
  registrationId,
  isInsideChange = false,
  selectedIds,
  onSelectedIdsChange,
  expectedVersion,
  onReload,
}: {
  registrationId: string
  isInsideChange?: boolean
  selectedIds?: string[]
  onSelectedIdsChange?: (ids: string[]) => void
  expectedVersion?: number
  onReload?: () => void
}) {
  return (
    <section
      aria-label="Přání na spolubydlící"
      className="space-y-3"
    >
      <RoommateWishesCard
        registrationId={registrationId}
        isInsideChange={isInsideChange}
        selectedIds={selectedIds}
        onSelectedIdsChange={onSelectedIdsChange}
        expectedVersion={expectedVersion}
        onReload={onReload}
      />
    </section>
  )
}
