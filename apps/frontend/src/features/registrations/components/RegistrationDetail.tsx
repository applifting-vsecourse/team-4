import type { ReactNode } from "react"

import { SECTIONS } from "@/app/routes"
import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { LoadError } from "@/components/LoadError"
import { Money } from "@/components/Money"
import { ParticipationBadge } from "@/components/ParticipationBadge"
import { PaymentStateBadge } from "@/components/PaymentStateBadge"
import { RefreshButton } from "@/components/RefreshButton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatCalendarRange, formatPragueDate, formatPragueDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type RegistrationDetail as Detail } from "@/features/registrations/api/eventRegistrationSchemas"
import { QuestionAnswersList } from "@/features/registrations/components/QuestionAnswersList"
import { ReceivedPaymentsTable } from "@/features/registrations/components/ReceivedPaymentsTable"

export const ORGANIZER_REGISTRATION_TABS = ["stay", "payments", "details", "history"] as const
export type OrganizerRegistrationTab = (typeof ORGANIZER_REGISTRATION_TABS)[number]

type RegistrationDetailProps = {
  activeTab?: OrganizerRegistrationTab
  onTabChange?: (tab: OrganizerRegistrationTab) => void
  registration: Detail
  /** When the shown data were read from the server (ms since epoch). */
  updatedAt: number
  isRefreshing: boolean
  /** The last refresh failed; `registration` is still from the one before. */
  hasRefreshFailed: boolean
  onRefresh: () => unknown
  /** Above the tabs, e.g. a request waiting for a decision. */
  notice?: ReactNode
  /** Records a payment; sits in the Platba card. */
  paymentAction?: ReactNode
  /** The registration's refunds, a card of the payments tab. */
  refunds?: ReactNode
  /** Transport, diet and health. */
  needs?: ReactNode
  /** The gender answer, its correction, the wishes and the rooms. */
  accommodation?: ReactNode
  /** Replaces the list of terms, e.g. with each term's proposal. */
  terms?: ReactNode
  /** The histories of the changes and of the evaluation. */
  history?: ReactNode
  /** The e-mails sent to the participant, below the histories. */
  emails?: ReactNode
}

// Organizer detail uses the same tab structure as the participant detail.
// Recording a payment refreshes it through the shared query key.
export function RegistrationDetail({
  registration,
  activeTab,
  onTabChange,
  updatedAt,
  isRefreshing,
  hasRefreshFailed,
  onRefresh,
  notice,
  paymentAction,
  refunds,
  needs,
  accommodation,
  terms,
  history,
  emails,
}: RegistrationDetailProps) {
  const updated = formatPragueDateTime(new Date(updatedAt).toISOString())

  return (
    <div
      className="space-y-6"
      aria-busy={isRefreshing}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          obdržena {formatPragueDateTime(registration.receivedAt)}
          {hasRefreshFailed ? null : `, aktualizováno ${updated}`}
        </p>
        <RefreshButton
          isRefreshing={isRefreshing}
          onRefresh={onRefresh}
        />
      </div>

      {hasRefreshFailed ? (
        <LoadError
          shownFrom={updatedAt}
          isRetrying={isRefreshing}
          onRetry={onRefresh}
        />
      ) : null}

      {notice}

      <Tabs
        variant="attached"
        value={activeTab}
        defaultValue="stay"
        onValueChange={(value) => {
          if (ORGANIZER_REGISTRATION_TABS.includes(value as OrganizerRegistrationTab)) {
            onTabChange?.(value as OrganizerRegistrationTab)
          }
        }}
      >
        <TabsList aria-label="Části přihlášky">
          <TabsTrigger value="stay">Pobyt</TabsTrigger>
          <TabsTrigger value="payments">Platby</TabsTrigger>
          <TabsTrigger value="details">Údaje přihlášky</TabsTrigger>
          <TabsTrigger value="history">Historie</TabsTrigger>
        </TabsList>
        <TabsContent
          value="stay"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <div className="min-w-0 space-y-6">
            {terms ?? <TermList registration={registration} />}
            {accommodation}
          </div>
        </TabsContent>
        <TabsContent
          value="payments"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <section
            id={SECTIONS.registrationPayments}
            aria-label="Platby"
            className="min-w-0 space-y-6"
          >
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle>Platba</CardTitle>
                  {paymentAction}
                </div>
              </CardHeader>
              <CardContent>
                <Payment registration={registration} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Přijaté platby</CardTitle>
              </CardHeader>
              <CardContent>
                <ReceivedPaymentsTable payments={registration.payments} />
              </CardContent>
            </Card>
            {refunds}
          </section>
        </TabsContent>
        <TabsContent
          value="details"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <div className="min-w-0 space-y-6">
            <section aria-label="Kontakt">
              <Card>
                <CardHeader>
                  <CardTitle>Kontakt</CardTitle>
                </CardHeader>
                <CardContent>
                  <DefinitionList>
                    <DefinitionRow label="E-mail">
                      <a
                        href={`mailto:${registration.email}`}
                        className="break-all text-foreground"
                      >
                        {registration.email}
                      </a>
                    </DefinitionRow>
                    <DefinitionRow label="Telefon">
                      <a
                        href={`tel:${registration.phone.replace(/\s/g, "")}`}
                        className="text-foreground tabular-nums"
                      >
                        {registration.phone}
                      </a>
                    </DefinitionRow>
                  </DefinitionList>
                </CardContent>
              </Card>
            </section>
            {registration.answers.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Údaje z přihlášky</CardTitle>
                </CardHeader>
                <CardContent>
                  <section aria-label="Otázky pořadatele">
                    <QuestionAnswersList
                      answers={registration.answers}
                      layout="grid"
                    />
                  </section>
                </CardContent>
              </Card>
            ) : null}

            {needs}
          </div>
        </TabsContent>
        <TabsContent
          value="history"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <div className="space-y-6">
            {history}
            {emails}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function TermList({ registration }: { registration: Detail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Termíny</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border text-sm">
          {registration.terms.map((term) => (
            <li
              key={term.termId}
              className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
            >
              <div>
                <p className="font-semibold">{term.label}</p>
                <p className="text-muted-foreground">
                  {formatCalendarRange(term.startDate, term.endDate)} · {formatCzk(term.priceMinor)}
                </p>
              </div>
              <ParticipationBadge status={term.status} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

// The remaining amount is the figure that decides what the organizer does
// next (G); the rest of the money and the received payments follow it.
function Payment({ registration }: { registration: Detail }) {
  const hasObligation = registration.paymentState !== "none"
  const isOverpaid = registration.balanceMinor < 0

  return (
    <section
      aria-label="Platba"
      className="space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        {hasObligation ? (
          <dl>
            <dt className="text-sm text-muted-foreground">
              {isOverpaid ? "Přeplatek" : "Zbývá zaplatit"}
            </dt>
            <dd className="font-mono text-h2">{formatCzk(Math.abs(registration.balanceMinor))}</dd>
          </dl>
        ) : null}
        <PaymentStateBadge state={registration.paymentState} />
      </div>
      <DefinitionList>
        {hasObligation ? (
          <DefinitionRow label="Celkem k úhradě">
            <Money minor={registration.amountDueMinor} />
          </DefinitionRow>
        ) : null}
        <DefinitionRow label="Zaplaceno">
          <Money minor={registration.paidMinor} />
        </DefinitionRow>
        {registration.reminderAt ? (
          <DefinitionRow label="Datum připomenutí platby">
            {formatPragueDate(registration.reminderAt)}
          </DefinitionRow>
        ) : null}
        {registration.variableSymbol ? (
          <DefinitionRow label="Variabilní symbol">
            <span className="font-mono">{registration.variableSymbol}</span>
          </DefinitionRow>
        ) : null}
      </DefinitionList>
    </section>
  )
}
