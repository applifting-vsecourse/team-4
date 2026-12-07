import { useEffect, useRef, useState, type ReactNode } from "react"
import { IconChevronDown, IconMapPin } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import { Link, useRouterState } from "@tanstack/react-router"

import { ROUTES, SECTIONS } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { DefinitionList, DefinitionRow } from "@/components/DefinitionList"
import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageHeader } from "@/components/PageHeader"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { RefreshButton } from "@/components/RefreshButton"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  formatCalendarDate,
  formatCalendarRange,
  formatPragueDate,
  formatPragueDateTime,
} from "@/lib/date"
import { formatCzk } from "@/lib/money"

import {
  participantChangesQueryOptions,
  participantRegistrationQueryOptions,
} from "@/features/registrations/api/participantRegistrationQueryOptions"
import { type ParticipantRegistration } from "@/features/registrations/api/participantRegistrationSchemas"
import { type ChangeProposal } from "@/features/registrations/api/registrationChangeSchemas"
import { ChangeRequestCard } from "@/features/registrations/components/ChangeRequestCard"
import { ChangeReviewDialog } from "@/features/registrations/components/ChangeReviewDialog"
import { ParticipantBalanceCallout } from "@/features/registrations/components/ParticipantBalanceCallout"
import { ParticipantPaymentSummary } from "@/features/registrations/components/ParticipantPaymentSummary"
import { PaymentQrCard } from "@/features/registrations/components/PaymentQrCard"
import { QuestionAnswersList } from "@/features/registrations/components/QuestionAnswersList"
import { RegistrationChangeActions } from "@/features/registrations/components/RegistrationChangeActions"
import { RegistrationHistory } from "@/features/registrations/components/RegistrationHistory"
import { RegistrationNeedsList } from "@/features/registrations/components/RegistrationNeedsSummary"
import { RegistrationTermStates } from "@/features/registrations/components/RegistrationTermStates"
import { RoommateWishesCard } from "@/features/registrations/components/RoommateWishesCard"
import { SimulatedPaymentHistory } from "@/features/registrations/components/SimulatedPaymentHistory"
import { formatBankAccount } from "@/features/registrations/lib/bankAccount"
import {
  describeKinds,
  formatChangeTime,
  historyEntryOf,
  toSummaryProps,
} from "@/features/registrations/lib/changeSummary"
import { genderText } from "@/features/registrations/lib/gender"
import { paymentLinkUrl } from "@/features/registrations/lib/paymentLink"
import { paymentOverview } from "@/features/registrations/lib/paymentOverview"
import {
  isRegistrationUnavailable,
  isSessionRefused,
} from "@/features/registrations/lib/sessionExpired"

const BackToList = () => <BackLink to={ROUTES.myRegistrations}>Moje přihlášky</BackLink>

export const PARTICIPANT_REGISTRATION_TABS = ["stay", "program", "details", "history"] as const
export type ParticipantRegistrationTab = (typeof PARTICIPANT_REGISTRATION_TABS)[number]

export function participantRegistrationTabForHash(
  hash: string,
): ParticipantRegistrationTab | undefined {
  const anchor = hash.replace(/^#/, "")
  if (!anchor) return undefined
  const stayAnchors: string[] = [
    SECTIONS.registrationTerms,
    SECTIONS.payment,
    SECTIONS.receivedPayments,
  ]
  if (stayAnchors.includes(anchor)) {
    return "stay"
  }
  const detailsAnchors: string[] = [SECTIONS.registrationDiet, SECTIONS.registrationQuestions]
  if (detailsAnchors.includes(anchor)) {
    return "details"
  }
  return "history"
}

// One own registration: terms and payment, selected-term programme, details,
// and history, including the received-payment summary.
type ParticipantRegistrationDetailProps = {
  registrationId: string
  /** What replaces the detail when the session has ended. */
  sessionEnded: ReactNode
  /** The own rooms of the confirmed terms (S4-02), owned by another feature. */
  renderRooms?: (registration: ParticipantRegistration, termId: string) => ReactNode
  /** The selected term's programme (F65), owned by another feature. */
  renderProgramme?: (registration: ParticipantRegistration, termId: string) => ReactNode
  selectedProgrammeTermId?: string
  activeTab: ParticipantRegistrationTab
  onTabChange: (tab: ParticipantRegistrationTab, programmeTermId?: string) => void
  onProgrammeTermChange: (termId: string, options?: { replace?: boolean }) => void
}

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
  const isLoaded = data !== undefined
  const lastScrolledHash = useRef<string | null>(null)
  const changes = changesQuery.data ?? []
  const historyChanges = [...changes].sort(
    (a, b) =>
      new Date(b.decidedAt ?? b.createdAt).getTime() -
      new Date(a.decidedAt ?? a.createdAt).getTime(),
  )
  const pendingRequest = changes.find((change) => change.status === "pending")
  const hasConfirmedTerm = data?.terms.some((term) => term.status === "confirmed") ?? false
  const programmeTerms = data?.terms.filter((term) => term.status !== "cancelled") ?? []
  const selectedProgrammeTerm =
    programmeTerms.find((term) => term.termId === selectedProgrammeTermId) ?? programmeTerms[0]
  const payment = data
    ? paymentOverview({
        terms: data.terms,
        selectedPriceMinor: data.selectedPriceMinor,
        amountDueMinor: data.amountDueMinor,
        paidMinor: data.paidMinor,
      })
    : null
  const isPaymentNeeded = payment?.kind === "confirmed" && payment.remainingMinor > 0
  const isChangeRequestTarget = hashTab === "history" && anchor !== SECTIONS.changeRequests
  const isTargetRequestLoaded = changes.some((change) => change.id === anchor)
  const [receivedPaymentsOpenOverride, setReceivedPaymentsOpenOverride] = useState<{
    hash: string
    open: boolean
  } | null>(null)
  const isReceivedPaymentsOpen =
    receivedPaymentsOpenOverride?.hash === anchor
      ? receivedPaymentsOpenOverride.open
      : anchor === SECTIONS.receivedPayments

  useEffect(() => {
    if (
      activeTab === "program" &&
      selectedProgrammeTerm &&
      selectedProgrammeTermId !== selectedProgrammeTerm.termId
    ) {
      onProgrammeTermChange(selectedProgrammeTerm.termId, { replace: true })
    }
  }, [activeTab, onProgrammeTermChange, selectedProgrammeTerm, selectedProgrammeTermId])

  // Hash navigation can run before async content exists. Wait for its tab and
  // entry to render before scrolling to the target.
  useEffect(() => {
    if (lastScrolledHash.current !== anchor) lastScrolledHash.current = null
    if (!isLoaded || !anchor || activeTab !== hashTab || lastScrolledHash.current === anchor) return
    if (isChangeRequestTarget && changesQuery.isPending) return

    const target =
      document.getElementById(anchor) ??
      (isChangeRequestTarget ? document.getElementById(SECTIONS.changeRequests) : null)
    if (!target?.isConnected || target.getClientRects().length === 0) return

    target.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    })
    lastScrolledHash.current = anchor
  }, [
    activeTab,
    anchor,
    changesQuery.isPending,
    hashTab,
    isChangeRequestTarget,
    isLoaded,
    isTargetRequestLoaded,
  ])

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
      <div className="flex flex-nowrap items-center justify-between gap-2 md:gap-4">
        <BackToList />
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton
            isRefreshing={query.isFetching || changesQuery.isFetching}
            onRefresh={() => {
              void query.refetch()
              void changesQuery.refetch()
            }}
          />
        </div>
      </div>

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
            compactOnMobile
            title={data.event.name}
            badge={data.isCancelled ? <Badge variant="secondary">Odhlášená přihláška</Badge> : null}
            description={
              <p className="flex items-start gap-2">
                <IconMapPin
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0"
                />
                <span className="wrap-break-word">{data.event.location}</span>
              </p>
            }
            actions={
              !data.isCancelled && (data.canChange || hasConfirmedTerm) ? (
                <RegistrationChangeActions
                  registrationId={registrationId}
                  {...(data.canChange
                    ? {
                        onCancelRegistration: () =>
                          setCancelProposal({
                            moves: [],
                            cancelledTermIds: data.terms
                              .filter((term) => term.status !== "cancelled")
                              .map((term) => term.termId),
                          }),
                      }
                    : {})}
                />
              ) : null
            }
          />

          <ParticipantBalanceCallout registration={data} />

          <Tabs
            variant="attached"
            mobileVariant="flush"
            mobileTabStyle="quiet"
            value={activeTab}
            className="min-w-0"
            onValueChange={(value) => {
              if (PARTICIPANT_REGISTRATION_TABS.includes(value as ParticipantRegistrationTab)) {
                onTabChange(
                  value as ParticipantRegistrationTab,
                  value === "program" ? selectedProgrammeTerm?.termId : undefined,
                )
              }
            }}
          >
            <TabsList aria-label="Části přihlášky">
              <TabsTrigger value="stay">Pobyt a platba</TabsTrigger>
              <TabsTrigger value="program">Program</TabsTrigger>
              <TabsTrigger value="details">Údaje přihlášky</TabsTrigger>
              <TabsTrigger value="history">Historie</TabsTrigger>
            </TabsList>

            <TabsContent
              value="stay"
              forceMount
              className="mt-0 min-w-0 data-[state=inactive]:hidden"
            >
              <div className="grid items-start gap-3 md:gap-4 lg:grid-cols-3 lg:gap-6">
                <div className="min-w-0 lg:col-span-2">
                  <Card
                    id={SECTIONS.registrationTerms}
                    padding="compact"
                    className="scroll-mt-20"
                  >
                    <CardHeader className="md:mt-2">
                      <div className="-mx-2 pb-2 md:mx-0">
                        <CardTitle>Termíny</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className="md:mb-2">
                      <div className="-mx-2 md:mx-0">
                        <RegistrationTermStates
                          compact
                          terms={data.terms.map((term) => ({
                            id: term.termId,
                            label: term.label,
                            details: formatCalendarRange(term.startDate, term.endDate),
                            state: term.status,
                            accommodation:
                              term.status === "confirmed"
                                ? (renderRooms?.(data, term.termId) ?? (
                                    <span className="text-muted-foreground">
                                      Údaje o ubytování nejsou dostupné.
                                    </span>
                                  ))
                                : undefined,
                          }))}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <aside
                  aria-label="Platba"
                  className="min-w-0 lg:col-span-1"
                >
                  <Card
                    id={SECTIONS.payment}
                    padding="compact"
                    className="scroll-mt-20"
                  >
                    <CardHeader className="md:mt-2">
                      <div className="-mx-2 pb-2 md:mx-0">
                        <CardTitle>Platba</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className="md:mb-2">
                      <div className="-mx-2 space-y-4 md:mx-0">
                        <ParticipantPaymentSummary
                          terms={data.terms}
                          selectedPriceMinor={data.selectedPriceMinor}
                          amountDueMinor={data.amountDueMinor}
                          paidMinor={data.paidMinor}
                          instructions={data.paymentInstructions}
                          presentation="detail-card"
                        />
                        {!data.isCancelled && isPaymentNeeded && data.paymentLinkToken ? (
                          <Button
                            className="w-full"
                            asChild
                          >
                            <a href={paymentLinkUrl(data.paymentLinkToken)}>Otevřít platbu</a>
                          </Button>
                        ) : null}

                        {data.paymentInstructions ? (
                          <div className="space-y-3">
                            <DefinitionList>
                              <DefinitionRow label="Číslo účtu">
                                <span className="font-mono wrap-break-word tabular-nums">
                                  {formatBankAccount(data.paymentInstructions.account)}
                                </span>
                              </DefinitionRow>
                              <DefinitionRow label="Variabilní symbol">
                                <span className="font-mono wrap-break-word tabular-nums">
                                  {data.paymentInstructions.variableSymbol}
                                </span>
                              </DefinitionRow>
                              <DefinitionRow label="Datum připomenutí platby">
                                {formatPragueDate(data.paymentInstructions.reminderAt)}
                              </DefinitionRow>
                            </DefinitionList>
                            {!data.isCancelled && hasConfirmedTerm && data.paymentLinkToken ? (
                              <div>
                                <div className="md:hidden">
                                  <Collapsible>
                                    <CollapsibleTrigger asChild>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        className="group min-h-11 w-full justify-between"
                                      >
                                        <span className="-mx-3 flex w-full items-center justify-between">
                                          Zobrazit QR kód
                                          <IconChevronDown
                                            aria-hidden
                                            className="transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                                          />
                                        </span>
                                      </Button>
                                    </CollapsibleTrigger>
                                    <CollapsibleContent className="min-w-0">
                                      <div className="pt-3">
                                        <PaymentQrCard
                                          link={paymentLinkUrl(data.paymentLinkToken)}
                                          presentation="payment-card"
                                        />
                                      </div>
                                    </CollapsibleContent>
                                  </Collapsible>
                                </div>
                                <div className="hidden border-t border-border pt-3 md:block">
                                  <PaymentQrCard
                                    link={paymentLinkUrl(data.paymentLinkToken)}
                                    presentation="payment-card"
                                  />
                                </div>
                              </div>
                            ) : null}
                          </div>
                        ) : null}

                        <Collapsible
                          open={isReceivedPaymentsOpen}
                          onOpenChange={(isOpen) =>
                            setReceivedPaymentsOpenOverride({ hash: anchor, open: isOpen })
                          }
                        >
                          <section
                            id={SECTIONS.receivedPayments}
                            className="scroll-mt-20"
                          >
                            <CollapsibleTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                className="group w-full justify-between"
                              >
                                <span className="-mx-3 flex w-full items-center justify-between">
                                  Přijaté platby
                                  <IconChevronDown
                                    aria-hidden
                                    className="transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                                  />
                                </span>
                              </Button>
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                              <div className="pt-3">
                                <SimulatedPaymentHistory
                                  payments={data.payments.map((payment) => ({
                                    id: payment.id,
                                    date: formatCalendarDate(payment.receivedOn),
                                    amount: formatCzk(payment.amountMinor),
                                    isSimulated: payment.source === "qr_link",
                                  }))}
                                />
                              </div>
                            </CollapsibleContent>
                          </section>
                        </Collapsible>
                      </div>
                    </CardContent>
                  </Card>
                </aside>
              </div>
            </TabsContent>

            <TabsContent
              value="program"
              forceMount
              className="mt-0 min-w-0 data-[state=inactive]:hidden"
            >
              {selectedProgrammeTerm ? (
                <Tabs
                  value={selectedProgrammeTerm.termId}
                  className="min-w-0"
                  onValueChange={onProgrammeTermChange}
                >
                  <HorizontalOverflowViewport>
                    <TabsList
                      aria-label="Termín programu"
                      className="w-max min-w-full"
                    >
                      {programmeTerms.map((term) => (
                        <TabsTrigger
                          key={term.termId}
                          value={term.termId}
                        >
                          {term.label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </HorizontalOverflowViewport>
                  <TabsContent
                    value={selectedProgrammeTerm.termId}
                    className="mt-0 min-w-0"
                  >
                    <div className="pt-1">
                      <p className="mb-3 text-sm text-muted-foreground">
                        {formatCalendarRange(
                          selectedProgrammeTerm.startDate,
                          selectedProgrammeTerm.endDate,
                        )}
                      </p>
                      {renderProgramme?.(data, selectedProgrammeTerm.termId)}
                    </div>
                  </TabsContent>
                </Tabs>
              ) : (
                <p className="text-sm text-muted-foreground">Zatím nejsou vybrané žádné termíny.</p>
              )}
            </TabsContent>

            <TabsContent
              value="details"
              forceMount
              className="mt-0 min-w-0 data-[state=inactive]:hidden"
            >
              <Card padding="compact">
                <CardContent className="md:my-2">
                  <div className="-mx-2 space-y-4 md:mx-0 md:space-y-6">
                    <section className="space-y-3">
                      <h2 className="text-h4">Osobní a kontaktní údaje</h2>
                      <DefinitionList layout="grid">
                        <DefinitionRow label="Jméno">{data.contact.firstName}</DefinitionRow>
                        <DefinitionRow label="Příjmení">{data.contact.lastName}</DefinitionRow>
                        <DefinitionRow label="E-mail">{data.contact.email}</DefinitionRow>
                        <DefinitionRow label="Telefon">{data.contact.phone}</DefinitionRow>
                        <DefinitionRow label="Pohlaví pro ubytování">
                          <div className="space-y-1">
                            <p>{genderText(data.contact.gender)}</p>
                            {data.contact.genderOther ? (
                              <p className="wrap-break-word">{data.contact.genderOther}</p>
                            ) : null}
                          </div>
                        </DefinitionRow>
                      </DefinitionList>
                    </section>

                    <section className="space-y-3">
                      <h2 className="text-h4">Doprava, strava a zdraví</h2>
                      <RegistrationNeedsList
                        values={data.needs}
                        layout="grid"
                      />
                    </section>

                    {data.questions.length > 0 ? (
                      <section
                        id={SECTIONS.registrationQuestions}
                        className="space-y-3"
                      >
                        <h2 className="text-h4">Odpovědi na otázky pořadatele</h2>
                        <QuestionAnswersList
                          layout="stacked"
                          answers={data.questions.map((question) => ({
                            questionId: question.id,
                            question: question.label,
                            option:
                              question.options.find(
                                (option) =>
                                  option.id ===
                                  data.answers.find((answer) => answer.questionId === question.id)
                                    ?.optionId,
                              )?.label ?? null,
                          }))}
                        />
                      </section>
                    ) : null}

                    {!data.isCancelled ? (
                      hasConfirmedTerm ? (
                        <RoommateWishesCard
                          registrationId={registrationId}
                          isReadOnly
                          headingWeight="normal"
                        />
                      ) : (
                        <section className="space-y-2">
                          <h2 className="text-h4">Přání na spolubydlící</h2>
                          <p className="text-sm text-muted-foreground">
                            Spolubydlící si můžete vybrat po potvrzení účasti.
                          </p>
                        </section>
                      )
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent
              value="history"
              forceMount
              className="mt-0 min-w-0 data-[state=inactive]:hidden"
            >
              <section
                id={SECTIONS.changeRequests}
                className="scroll-mt-20 space-y-3 rounded-xl bg-card p-4 text-card-foreground shadow-sm md:p-6"
              >
                <h2 className="text-lg font-semibold">Historie změn ({historyChanges.length})</h2>
                {historyChanges.length > 0 ? (
                  <RegistrationHistory
                    entries={historyChanges.map(historyEntryOf)}
                    compact
                    openId={isTargetRequestLoaded ? anchor : undefined}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">Zatím tu nejsou žádné změny.</p>
                )}
              </section>
            </TabsContent>
          </Tabs>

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
                void query.refetch()
                void changesQuery.refetch()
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
          <div className="grid items-start gap-6 lg:grid-cols-3">
            <Skeleton className="h-72 w-full lg:col-span-2" />
            <Skeleton className="h-48 w-full" />
          </div>
        </LoadingBlock>
      ) : null}
    </section>
  )
}
