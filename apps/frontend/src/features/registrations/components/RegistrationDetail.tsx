import type { ReactNode } from "react"

import { SECTIONS } from "@/app/routes"
import { DefinitionList, DefinitionRow } from "@/components/DefinitionList"
import { LoadError } from "@/components/LoadError"
import { Money } from "@/components/Money"
import { ParticipationBadge } from "@/components/ParticipationBadge"
import { RefreshButton } from "@/components/RefreshButton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatCalendarRange, formatPragueDate, formatPragueDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import { type RegistrationDetail as Detail } from "@/features/registrations/api/eventRegistrationSchemas"
import { PaymentStateBadge } from "@/features/registrations/components/PaymentStateBadge"
import { QuestionAnswersList } from "@/features/registrations/components/QuestionAnswersList"
import { ReceivedPaymentsTable } from "@/features/registrations/components/ReceivedPaymentsTable"

type RegistrationDetailProps = {
  registration: Detail
  /** When the shown data were read from the server (ms since epoch). */
  updatedAt: number
  isRefreshing: boolean
  /** The last refresh failed; `registration` is still from the one before. */
  hasRefreshFailed: boolean
  onRefresh: () => unknown
  /** Above the columns, e.g. a request waiting for a decision. */
  notice?: ReactNode
  /** Records a payment; sits in the Platba card. */
  paymentAction?: ReactNode
  /** Transport, diet and health (F63). */
  needs?: ReactNode
  /** The gender answer, its correction, the wishes and the rooms (F64, S4-05). */
  accommodation?: ReactNode
  /** Replaces the list of terms, e.g. with each term's proposal (S3-01). */
  terms?: ReactNode
  /** The histories of the changes and of the evaluation (S3-01). */
  history?: ReactNode
}

// The organizer's view of one registration in brand G (S5-T03-2): one page,
// what the registration is about in the main column, money and contact in the
// aside. Recording a payment (S2-12) refreshes it through the shared query key.
export function RegistrationDetail({
  registration,
  updatedAt,
  isRefreshing,
  hasRefreshFailed,
  onRefresh,
  notice,
  paymentAction,
  needs,
  accommodation,
  terms,
  history,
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
          {hasRefreshFailed ? null : ` · aktualizováno ${updated}`}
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

      {/* Two DOM blocks, so reading, Tab and the eye follow one order; one column below lg. */}
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {terms ?? <TermList registration={registration} />}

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
          {accommodation}
          {history}
        </div>

        <aside
          aria-label="Platba a kontakt"
          className="min-w-0 space-y-6"
        >
          <Card id={SECTIONS.registrationPayments}>
            <CardHeader>
              <CardTitle>Platba</CardTitle>
            </CardHeader>
            <CardContent>
              <Payment
                registration={registration}
                action={paymentAction}
              />
            </CardContent>
          </Card>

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
        </aside>
      </div>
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
function Payment({ registration, action }: { registration: Detail; action: ReactNode }) {
  const hasObligation = registration.paymentState !== "none"
  const isOverpaid = registration.balanceMinor < 0

  return (
    <section
      aria-label="Platba"
      className="space-y-4"
    >
      {hasObligation ? (
        <div className="flex items-start justify-between gap-3">
          <dl>
            <dt className="text-sm text-muted-foreground">
              {isOverpaid ? "Přeplatek" : "Zbývá zaplatit"}
            </dt>
            <dd className="font-mono text-h2">{formatCzk(Math.abs(registration.balanceMinor))}</dd>
          </dl>
          <PaymentStateBadge state={registration.paymentState} />
        </div>
      ) : null}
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
      {action}
      <div className="space-y-3 border-t border-border pt-4">
        <h3 className="text-sm font-semibold">Přijaté platby</h3>
        <ReceivedPaymentsTable payments={registration.payments} />
      </div>
    </section>
  )
}
