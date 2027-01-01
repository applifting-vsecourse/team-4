import type { ReactNode } from "react"

import { SECTIONS } from "@/app/routes"
import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { LoadError } from "@/components/LoadError"
import { RefreshButton } from "@/components/RefreshButton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatPragueDateTime } from "@/lib/date"

import { type RegistrationDetail as Detail } from "@/features/registrations/api/eventRegistrationSchemas"
import { QuestionAnswersList } from "@/features/registrations/components/QuestionAnswersList"
import { ReceivedPaymentsTable } from "@/features/registrations/components/RegistrationDetail/ReceivedPaymentsTable"
import { RegistrationPayment } from "@/features/registrations/components/RegistrationDetail/RegistrationPayment"
import { RegistrationTermList } from "@/features/registrations/components/RegistrationDetail/RegistrationTermList"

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
            {terms ?? <RegistrationTermList registration={registration} />}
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
                <RegistrationPayment registration={registration} />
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
