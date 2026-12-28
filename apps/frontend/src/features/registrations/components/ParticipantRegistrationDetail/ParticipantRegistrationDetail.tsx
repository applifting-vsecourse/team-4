import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useRouterState } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPragueDateTime } from "@/lib/date"

import {
  participantChangesQueryOptions,
  participantRegistrationQueryOptions,
} from "@/features/registrations/api/participantRegistrationQueryOptions"
import { type ParticipantRegistration } from "@/features/registrations/api/participantRegistrationSchemas"
import { type ChangeProposal } from "@/features/registrations/api/registrationChangeSchemas"
import { ChangeRequestCard } from "@/features/registrations/components/ChangeRequestCard"
import { ChangeReviewDialog } from "@/features/registrations/components/ChangeReviewDialog/ChangeReviewDialog"
import { DetailHeader } from "@/features/registrations/components/ParticipantRegistrationDetail/DetailHeader/DetailHeader"
import { DetailToolbar } from "@/features/registrations/components/ParticipantRegistrationDetail/DetailToolbar"
import { useHashTargetScroll } from "@/features/registrations/components/ParticipantRegistrationDetail/hooks/useHashTargetScroll"
import { useProgrammeTerm } from "@/features/registrations/components/ParticipantRegistrationDetail/hooks/useProgrammeTerm"
import {
  cancellationOf,
  newestChangesFirst,
} from "@/features/registrations/components/ParticipantRegistrationDetail/lib/participantRegistrationView"
import { ParticipantBalanceCallout } from "@/features/registrations/components/ParticipantRegistrationDetail/ParticipantBalanceCallout"
import { RegistrationTabs } from "@/features/registrations/components/ParticipantRegistrationDetail/RegistrationTabs/RegistrationTabs"
import {
  describeKinds,
  formatChangeTime,
  toSummaryProps,
} from "@/features/registrations/lib/changeSummary"
import {
  participantRegistrationTabForHash,
  type ParticipantRegistrationTab,
} from "@/features/registrations/lib/participantRegistrationTabs"
import {
  isRegistrationUnavailable,
  isSessionRefused,
} from "@/features/registrations/lib/sessionExpired"

type ParticipantRegistrationDetailProps = {
  registrationId: string
  /** What replaces the detail when the session has ended. */
  sessionEnded: ReactNode
  /** The own rooms of the confirmed terms, owned by another feature. */
  renderRooms?: (registration: ParticipantRegistration, termId: string) => ReactNode
  /** The selected term's programme, owned by another feature. */
  renderProgramme?: (registration: ParticipantRegistration, termId: string) => ReactNode
  selectedProgrammeTermId?: string
  activeTab: ParticipantRegistrationTab
  onTabChange: (tab: ParticipantRegistrationTab, programmeTermId?: string) => void
  onProgrammeTermChange: (termId: string, options?: { replace?: boolean }) => void
}

// One own registration: stay, payments, selected-term programme, details,
// and history, including the received-payment summary.
export function ParticipantRegistrationDetail({
  registrationId,
  sessionEnded,
  renderRooms,
  renderProgramme,
  selectedProgrammeTermId,
  activeTab,
  onTabChange,
  onProgrammeTermChange,
}: ParticipantRegistrationDetailProps) {
  const query = useQuery(participantRegistrationQueryOptions(registrationId))
  const changesQuery = useQuery(participantChangesQueryOptions(registrationId))
  const [cancelProposal, setCancelProposal] = useState<ChangeProposal | null>(null)
  const { data } = query
  const hash = useRouterState({ select: (state) => state.location.hash })
  const anchor = hash.replace(/^#/, "")
  const hashTab = participantRegistrationTabForHash(hash)
  const changes = changesQuery.data ?? []
  const pendingRequest = changes.find((change) => change.status === "pending")
  const hasConfirmedTerm = data?.terms.some((term) => term.status === "confirmed") ?? false
  const isTargetRequestLoaded = changes.some((change) => change.id === anchor)
  const { programmeTerms, selectedProgrammeTerm } = useProgrammeTerm({
    registration: data,
    activeTab,
    selectedProgrammeTermId,
    onProgrammeTermChange,
  })
  useHashTargetScroll({
    anchor,
    hashTab,
    activeTab,
    isLoaded: data !== undefined,
    isChangesPending: changesQuery.isPending,
    isTargetRequestLoaded,
  })
  const reload = () => {
    void query.refetch()
    void changesQuery.refetch()
  }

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
    <section
      aria-busy={query.isFetching}
      className="space-y-3 md:space-y-4"
    >
      <DetailToolbar
        isRefreshing={query.isFetching || changesQuery.isFetching}
        onRefresh={reload}
      />

      {query.isError ? (
        <LoadError
          shownFrom={data ? query.dataUpdatedAt : undefined}
          isRetrying={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : null}

      {data ? (
        <>
          <DetailHeader
            registrationId={registrationId}
            registration={data}
            hasConfirmedTerm={hasConfirmedTerm}
            onCancelRegistration={() => setCancelProposal(cancellationOf(data))}
          />

          <ParticipantBalanceCallout registration={data} />

          <RegistrationTabs
            registrationId={registrationId}
            registration={data}
            hasConfirmedTerm={hasConfirmedTerm}
            activeTab={activeTab}
            onTabChange={onTabChange}
            renderRooms={renderRooms}
            renderProgramme={renderProgramme}
            programmeTerms={programmeTerms}
            selectedProgrammeTerm={selectedProgrammeTerm}
            onProgrammeTermChange={onProgrammeTermChange}
            changes={newestChangesFirst(changes)}
            openChangeId={isTargetRequestLoaded ? anchor : undefined}
          />

          {changesQuery.isError ? (
            <LoadError
              title="Změny přihlášky se nepodařilo načíst"
              isRetrying={changesQuery.isFetching}
              onRetry={() => changesQuery.refetch()}
            />
          ) : null}

          {pendingRequest ? (
            <ChangeRequestCard
              status="pending"
              kind={describeKinds(pendingRequest.kinds)}
              submittedAt={formatChangeTime(pendingRequest.createdAt)}
              summary={toSummaryProps(pendingRequest.summary)}
            />
          ) : null}

          {query.isError ? null : (
            <p className="text-sm text-muted-foreground">
              Aktualizováno {formatPragueDateTime(new Date(query.dataUpdatedAt).toISOString())}
            </p>
          )}

          {cancelProposal ? (
            <ChangeReviewDialog
              target={{ kind: "own", registrationId: registrationId }}
              proposal={cancelProposal}
              openedVersion={data.version}
              onClose={() => setCancelProposal(null)}
              onDone={() => setCancelProposal(null)}
              onReload={() => {
                setCancelProposal(null)
                reload()
              }}
            />
          ) : null}
        </>
      ) : query.isPending ? (
        <LoadingBlock
          label="Načítání přihlášky"
          className="space-y-4"
        >
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-72 w-full" />
        </LoadingBlock>
      ) : null}
    </section>
  )
}
