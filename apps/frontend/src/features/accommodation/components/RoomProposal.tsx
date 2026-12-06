import type { ReactNode } from "react"
import { IconBed, IconChevronDown, IconLock, IconSparkles, IconUsers } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { FormError } from "@/components/FormError"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Notice } from "@/components/Notice"
import { PageSection } from "@/components/PageSection"
import { PendingButton } from "@/components/PendingButton"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import type { RoomProposalStatus } from "@/features/accommodation/api/roomProposalSchemas"
import { RoomCardHeading } from "@/features/accommodation/components/RoomCardHeading"
import type { EvaluationTerm } from "@/features/accommodation/components/TermEvaluation"
import { useShownLabels } from "@/features/accommodation/lib/attributeLabelsContext"
import {
  PROPOSAL_STATUS_BADGE,
  proposalChangeSummary,
  unplacedReasonText,
  type ProposalPerson,
  type RoomProposalLayout,
} from "@/features/accommodation/lib/roomProposalView"

export type RoomProposalProps = {
  terms: EvaluationTerm[]
  selectedTermId: string
  mode: "automatic" | "manual"
  status: RoomProposalStatus
  /** The shown layout: the last usable proposal of the term. */
  layout?: RoomProposalLayout
  /** When the shown layout was proposed, e.g. "dnes 14:32". */
  proposedAt?: string
  /** The shown layout no longer matches the term (a later run failed after a change). */
  isShownStale?: boolean
  hasApplyAction?: boolean
  /** The hard attribute, e.g. "Pohlaví"; for the reason H. */
  attribute?: string | null
  /** The rule stored with the shown calculation, independent of current settings. */
  proposalHardAttribute?: string | null
  /** The term could not be loaded; nothing else is shown as valid. */
  isLoadFailed?: boolean
  /** The term is loading: the term tabs stay, the content is a placeholder. */
  isLoading?: boolean
  /** Another term is loading: the previous one stays shown but inert. */
  isSwitching?: boolean
  onPropose?: () => void
  /**
   * "Použít návrh" (#390) beside "Navrhnout pokoje". Always rendered: the
   * action hides its own button, so its dialog outlives a refetch that makes
   * the proposal stale.
   */
  applyAction?: ReactNode
  /** "Navrhnout pokoje" was refused or failed, already worded; the shown data stay. */
  proposeError?: string
  onRetryLoad?: () => void
}

function countWithCzechNoun(value: number, one: string, few: string, many: string) {
  const noun = value === 1 ? one : value >= 2 && value <= 4 ? few : many
  return `${value} ${noun}`
}

function ProposalResultSummary({ layout }: { layout: RoomProposalLayout }) {
  const { summary } = layout
  const parts = [
    countWithCzechNoun(summary.placed, "ubytovaná osoba", "ubytované osoby", "ubytovaných osob"),
    countWithCzechNoun(summary.unplaced, "osoba bez pokoje", "osoby bez pokoje", "osob bez pokoje"),
    countWithCzechNoun(summary.rooms, "obsazený pokoj", "obsazené pokoje", "obsazených pokojů"),
    countWithCzechNoun(summary.extraBeds, "přistýlka", "přistýlky", "přistýlek"),
  ]
  return (
    <p className="flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
      {parts.map((part, index) => (
        <span key={part}>
          {index > 0 ? <span aria-hidden="true">· </span> : null}
          {part}
        </span>
      ))}
    </p>
  )
}

function PersonChange({ person, isPending }: { person: ProposalPerson; isPending: boolean }) {
  if (!isPending) return null
  if (person.change === "new") {
    return <span className="text-sm text-muted-foreground">Nové umístění</span>
  }
  if (person.change === "moved") {
    return (
      <span className="text-sm text-muted-foreground">
        {person.savedRoom ? `Z ${person.savedRoom}` : "Přesun"}
      </span>
    )
  }
  if (person.change === "removed") {
    return (
      <span className="text-sm text-muted-foreground">
        {person.savedRoom ? `Odebrání z ${person.savedRoom}` : "Odebrání"}
      </span>
    )
  }
  return null
}

function PersonName({ person }: { person: ProposalPerson }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1 break-words">
      {person.isLocked ? (
        <IconLock
          className="size-3.5 shrink-0"
          aria-label="Zamčené umístění"
        />
      ) : null}
      {person.name}
    </span>
  )
}

const WARNING_TEXT = {
  mixed: "Zamčení účastníci patří do různých skupin. Návrh pokoj ponechá a nikoho nepřidá.",
  overCapacity: "Zamčených osob je víc než lůžek. Návrh pokoj ponechá a nikoho nepřidá.",
}

function ValueBadge({ attribute, value }: { attribute: string | null; value: string | null }) {
  const labels = useShownLabels()
  if (!attribute) return null
  return (
    <Badge variant="outline">
      {value === null ? "Bez určující hodnoty" : labels.value(attribute, value)}
    </Badge>
  )
}

function RoomCard({
  room,
  hardAttribute,
  showWarning: shouldShowWarning = true,
  showPendingChanges: shouldShowPendingChanges,
}: {
  room: RoomProposalLayout["rooms"][number]
  hardAttribute: string | null
  showWarning?: boolean
  showPendingChanges: boolean
}) {
  return (
    <li>
      <section
        aria-label={`Pokoj ${room.label}`}
        className="overflow-hidden rounded-lg border border-border bg-card"
      >
        <div className="flex min-h-11 items-center px-3 py-2">
          <RoomCardHeading
            label={room.label}
            occupied={room.people.length}
            capacity={room.beds + room.extraBeds}
          />
        </div>
        {shouldShowWarning && room.warning ? (
          <p className="px-3 pb-2 text-sm text-muted-foreground">{WARNING_TEXT[room.warning]}</p>
        ) : null}
        {room.people.length > 0 ? (
          <ul className="space-y-1 px-3 pb-3">
            {room.people.map((person) => (
              <li
                key={person.id}
                className="flex flex-wrap items-center gap-x-2 gap-y-1 py-0.5"
              >
                <PersonName person={person} />
                <ValueBadge
                  attribute={hardAttribute}
                  value={person.value}
                />
                <PersonChange
                  person={person}
                  isPending={shouldShowPendingChanges}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </li>
  )
}

function OccupiedRooms({
  layout,
  hardAttribute,
  showPendingChanges: shouldShowPendingChanges,
}: {
  layout: RoomProposalLayout
  hardAttribute: string | null
  showPendingChanges: boolean
}) {
  const rooms = layout.rooms.filter((room) => room.people.length > 0)
  if (rooms.length === 0) return null
  return (
    <ul className="grid items-start gap-3 md:grid-cols-2">
      {rooms.map((room) => (
        <RoomCard
          key={room.id}
          room={room}
          hardAttribute={hardAttribute}
          showPendingChanges={shouldShowPendingChanges}
        />
      ))}
    </ul>
  )
}

function EmptyRooms({
  layout,
  hardAttribute,
}: {
  layout: RoomProposalLayout
  hardAttribute: string | null
}) {
  const rooms = layout.rooms.filter((room) => room.people.length === 0)
  const warned = rooms.filter((room) => room.warning)
  if (rooms.length === 0) return null
  return (
    <div className="space-y-2">
      {warned.length > 0 ? (
        <section aria-label="Upozornění prázdných pokojů">
          <ul className="space-y-1 text-sm text-muted-foreground">
            {warned.map((room) =>
              room.warning ? (
                <li key={room.id}>
                  <span className="font-medium text-foreground">{room.label}:</span>{" "}
                  {WARNING_TEXT[room.warning]}
                </li>
              ) : null,
            )}
          </ul>
        </section>
      ) : null}
      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="group min-h-11 w-full justify-between text-left"
          >
            Volné pokoje ({rooms.length})
            <IconChevronDown
              aria-hidden
              className="text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
            />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="grid items-start gap-3 pt-2 md:grid-cols-2">
            {rooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                hardAttribute={hardAttribute}
                showWarning={false}
                showPendingChanges={false}
              />
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}

function UnplacedList({
  layout,
  attribute,
  hardAttribute,
  showPendingChanges: shouldShowPendingChanges,
}: {
  layout: RoomProposalLayout
  attribute?: string | null
  hardAttribute: string | null
  showPendingChanges: boolean
}) {
  return (
    <section
      aria-labelledby="room-proposal-unplaced-heading"
      className="space-y-2"
    >
      <h3
        id="room-proposal-unplaced-heading"
        className="text-sm font-medium"
      >
        Bez pokoje v návrhu
      </h3>
      <ul className="space-y-2">
        {layout.unplaced.map((person) => (
          <li
            key={person.id}
            className="space-y-1"
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <PersonName person={person} />
              <ValueBadge
                attribute={hardAttribute}
                value={person.value}
              />
              <PersonChange
                person={person}
                isPending={shouldShowPendingChanges}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {unplacedReasonText(person.reason, attribute)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Spec §6: listed apart from the unplaced; applying a proposal never changes the lock.
function LockConflicts({
  layout,
  hardAttribute,
}: {
  layout: RoomProposalLayout
  hardAttribute: string | null
}) {
  return (
    <section
      aria-labelledby="room-proposal-conflicts-heading"
      className="space-y-2"
    >
      <h3
        id="room-proposal-conflicts-heading"
        className="text-sm font-medium"
      >
        Konflikty zámků
      </h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Účastník</TableHead>
            <TableHead>Konflikt</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {layout.lockConflicts.map((conflict) => (
            <TableRow key={conflict.id}>
              <TableCell className="whitespace-normal">
                <span className="inline-flex items-center gap-1">
                  <IconLock
                    className="size-3.5 shrink-0"
                    aria-label="Zamčené umístění"
                  />
                  {conflict.name}
                  <ValueBadge
                    attribute={hardAttribute}
                    value={conflict.value}
                  />
                </span>
              </TableCell>
              <TableCell className="whitespace-normal">
                Zámek do nedostupného pokoje {conflict.room}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}

function StatusNotice({
  status,
  mode,
  hasLayout,
  isShownStale,
}: Pick<RoomProposalProps, "status" | "mode" | "isShownStale"> & { hasLayout: boolean }) {
  const retryLabel = isShownStale ? "Vytvořit nový návrh" : "Navrhnout pokoje"
  switch (status) {
    case "applied":
      return (
        <Notice
          tone="success"
          title="Návrh je použitý"
        >
          {mode === "automatic"
            ? "Uložené rozdělení odpovídá tomuto návrhu. Automatický návrh se za chvíli spustí znovu a může navrhnout další úpravy."
            : "Uložené rozdělení odpovídá tomuto návrhu. Po další změně podkladů bude neaktuální."}
        </Notice>
      )
    case "stale":
      return (
        <Notice
          tone="warning"
          title="Podklady se od návrhu změnily"
        >
          {mode === "automatic"
            ? "Nový návrh vznikne automaticky; můžete ho vytvořit hned tlačítkem Vytvořit nový návrh."
            : "Nový návrh spustíte tlačítkem Vytvořit nový návrh."}
        </Notice>
      )
    case "failed":
    case "timeout":
      // The proposal action above is the retry.
      return (
        <Notice
          tone="error"
          title={
            status === "failed"
              ? `Návrh pokojů se nezdařil. Zkuste to znovu tlačítkem ${retryLabel}.`
              : `Návrh pokojů nedoběhl v časovém limitu. Zkuste to znovu tlačítkem ${retryLabel}.`
          }
        >
          {hasLayout
            ? isShownStale
              ? "Níže je poslední dokončený návrh; podklady se od něj změnily."
              : "Níže je poslední dokončený návrh."
            : null}
        </Notice>
      )
    case "none":
      return (
        <Notice
          tone="info"
          title="Termín zatím nemá návrh pokojů"
        >
          {mode === "automatic"
            ? "Návrh vznikne automaticky po změně podkladů; můžete ho vytvořit hned tlačítkem Navrhnout pokoje."
            : "Vytvořte návrh tlačítkem Navrhnout pokoje."}
        </Notice>
      )
    default:
      return null
  }
}

// Správa akce → Ubytování → vybraný termín (#385, phase-2 spec §6–7): the room
// proposal of one term, kept apart from the saved placements: who goes to
// which room, who has no room and why, and what would change. Proposing never
// changes a saved placement or a participation. Design only: every value is
// passed in.
export function RoomProposal({
  terms,
  selectedTermId,
  mode,
  status,
  layout,
  proposedAt,
  isShownStale = false,
  hasApplyAction = false,
  attribute,
  proposalHardAttribute = null,
  isLoadFailed = false,
  isLoading = false,
  isSwitching = false,
  onPropose,
  applyAction,
  proposeError,
  onRetryLoad,
}: RoomProposalProps) {
  const labels = useShownLabels()
  const selectedTerm = terms.find((term) => term.id === selectedTermId)
  const isRunning = status === "running"
  const badge = PROPOSAL_STATUS_BADGE[status]
  const shownHardAttribute = layout ? proposalHardAttribute : null
  const shownAttributeLabel = layout
    ? shownHardAttribute
      ? labels.attribute(shownHardAttribute)
      : null
    : attribute

  const content = (
    <>
      {isLoadFailed ? (
        <LoadError
          title="Návrh pokojů se nepodařilo načíst"
          onRetry={onRetryLoad}
        />
      ) : isLoading ? (
        <LoadingBlock label="Načítání návrhu pokojů">
          <Skeleton className="h-96 w-full" />
        </LoadingBlock>
      ) : (
        <div
          className="space-y-4"
          inert={isSwitching}
          aria-busy={isSwitching}
        >
          <Card>
            <CardContent>
              <div className="space-y-3">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">
                        {selectedTerm?.label}, {selectedTerm?.dates}
                      </p>
                      {status === "none" ? null : (
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      )}
                    </div>
                    {layout && !isShownStale && status !== "applied" ? (
                      <p className="text-base font-semibold">
                        {proposalChangeSummary(layout.summary) ?? "Beze změn"}
                      </p>
                    ) : null}
                    {layout ? <ProposalResultSummary layout={layout} /> : null}
                    {proposedAt ? (
                      <p className="text-xs text-muted-foreground">Návrh vytvořen {proposedAt}</p>
                    ) : null}
                    {layout && shownHardAttribute ? (
                      <p className="text-sm text-muted-foreground">
                        {`Rozdělení podle ${labels.attribute(shownHardAttribute).toLocaleLowerCase("cs")}`}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                    <PendingButton
                      variant={hasApplyAction && !isRunning ? "outline" : "default"}
                      isPending={isRunning}
                      icon={<IconSparkles />}
                      onClick={onPropose}
                    >
                      {isRunning
                        ? "Navrhuje se…"
                        : isShownStale || status === "stale"
                          ? "Vytvořit nový návrh"
                          : "Navrhnout pokoje"}
                    </PendingButton>
                    {applyAction}
                  </div>
                </div>
                <StatusNotice
                  status={status}
                  mode={mode}
                  hasLayout={layout !== undefined}
                  isShownStale={isShownStale}
                />
                {proposeError ? (
                  <FormError
                    title="Návrh pokojů se nepodařilo spustit"
                    message={proposeError}
                  />
                ) : null}
              </div>
            </CardContent>
          </Card>

          {layout ? (
            layout.isEmpty ? (
              <>
                <EmptyState
                  icon={IconUsers}
                  title="V termínu nejsou potvrzení účastníci"
                />
                <EmptyRooms
                  layout={layout}
                  hardAttribute={shownHardAttribute}
                />
              </>
            ) : layout.rooms.length === 0 ? (
              <>
                <EmptyState
                  icon={IconBed}
                  title="Termín nemá dostupný pokoj"
                />
                {layout.unplaced.length > 0 ? (
                  <UnplacedList
                    layout={layout}
                    attribute={shownAttributeLabel}
                    hardAttribute={shownHardAttribute}
                    showPendingChanges={status !== "applied" && !isShownStale}
                  />
                ) : null}
                {layout.lockConflicts.length > 0 ? (
                  <LockConflicts
                    layout={layout}
                    hardAttribute={shownHardAttribute}
                  />
                ) : null}
              </>
            ) : (
              <>
                {!layout.isComplete ? (
                  <Notice
                    tone="warning"
                    title="Rozdělení nemusí být nejlepší možné"
                  >
                    Výpočet nestihl v časovém limitu prověřit všechny možnosti; rozdělení dodržuje
                    všechna pravidla.
                  </Notice>
                ) : null}
                <OccupiedRooms
                  layout={layout}
                  hardAttribute={shownHardAttribute}
                  showPendingChanges={status !== "applied" && !isShownStale}
                />
                {layout.unplaced.length > 0 ? (
                  <UnplacedList
                    layout={layout}
                    attribute={shownAttributeLabel}
                    hardAttribute={shownHardAttribute}
                    showPendingChanges={status !== "applied" && !isShownStale}
                  />
                ) : null}
                <EmptyRooms
                  layout={layout}
                  hardAttribute={shownHardAttribute}
                />
                {layout.lockConflicts.length > 0 ? (
                  <LockConflicts
                    layout={layout}
                    hardAttribute={shownHardAttribute}
                  />
                ) : null}
              </>
            )
          ) : null}
        </div>
      )}
    </>
  )

  return <RoomProposalFrame>{content}</RoomProposalFrame>
}

export function RoomProposalFrame({ children }: { children: ReactNode }) {
  return (
    <PageSection
      title="Návrh pokojů"
      headingId="room-proposal-heading"
    >
      {children}
    </PageSection>
  )
}
