import type { ReactNode } from "react"
import { IconUsers } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { InfoTooltip } from "@/components/InfoTooltip"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PageSection } from "@/components/PageSection"
import { Skeleton } from "@/components/ui/skeleton"

import { AssignmentBoard } from "@/features/accommodation/components/RoomAssignmentSection/AssignmentBoard"
import { useShownLabels } from "@/features/accommodation/lib/attributeLabelsContext"
import type { PlacementBoard } from "@/features/accommodation/lib/placements"

import "@/features/accommodation/components/RoomAssignmentSection/room-assignment.css"

export type RoomAssignmentProps = {
  /** The placements of the selected term; absent while they load or after a failed load. */
  board?: PlacementBoard
  isLoadFailed?: boolean
  onRetryLoad?: () => unknown
  /** Another term is loading: the previous one stays shown but inert. */
  isSwitching?: boolean
  /** A placement is being saved: nothing else can be moved meanwhile. */
  isSaving?: boolean
  /** Places the participant in the room, or removes the placement with `null`. */
  onMove: (personId: string, roomId: string | null) => unknown
  onLock: (personId: string, isLocked: boolean) => unknown
  /** Beside the heading, e.g. the publication of the placements. */
  actions?: ReactNode
  /** Above the board, e.g. a failed load of the publication. */
  notice?: ReactNode
}

const SECTION_TITLE = "Uložené rozdělení"

// The confirmed participants of the selected term, its rooms with their
// occupancy, and the participants without a room. A participant is dragged to a
// room or to "Bez pokoje"; the menu of each participant does the same from the
// keyboard.
export function RoomAssignment({
  board,
  isLoadFailed = false,
  onRetryLoad,
  isSwitching = false,
  isSaving = false,
  onMove,
  onLock,
  actions,
  notice,
}: RoomAssignmentProps) {
  const labels = useShownLabels()
  const content = (
    <>
      {notice}
      {isLoadFailed ? (
        <LoadError
          title="Rozdělení do pokojů se nepodařilo načíst"
          onRetry={onRetryLoad}
        />
      ) : !board ? (
        <LoadingBlock
          label="Načítání rozdělení do pokojů"
          className="flex flex-col gap-4 lg:flex-row"
        >
          <Skeleton className="h-64 lg:w-72 lg:shrink-0" />
          <Skeleton className="h-64 lg:flex-1" />
        </LoadingBlock>
      ) : board.people.length === 0 ? (
        <EmptyState
          icon={IconUsers}
          title="V termínu nejsou potvrzení účastníci"
        />
      ) : (
        <AssignmentBoard
          board={board}
          isInert={isSwitching}
          isSaving={isSaving}
          onMove={onMove}
          onLock={onLock}
        />
      )}
    </>
  )

  return (
    <PageSection
      title={
        <span className="inline-flex items-center gap-2">
          {SECTION_TITLE}
          <InfoTooltip
            label="Informace o rozdělení pokojů"
            text={`${board ? (board.hardAttribute ? `Rozdělení podle ${labels.attribute(board.hardAttribute).toLocaleLowerCase("cs")}.` : "Bez tvrdého pravidla. ") : ""}Účastníky přetáhněte do pokoje nebo do části Bez pokoje. Přesunout je můžete také přes nabídku Akce u každého účastníka.`}
          />
        </span>
      }
      headingLabel={SECTION_TITLE}
      isBusy={isSaving || isSwitching}
      actions={actions}
    >
      {content}
    </PageSection>
  )
}
