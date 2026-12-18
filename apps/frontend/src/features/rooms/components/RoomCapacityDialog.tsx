import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { type RoomInput } from "@/features/rooms/api/roomSchemas"
import { type CapacityConflict } from "@/features/rooms/components/CapacityConflictAlert"
import { RoomCapacityForm } from "@/features/rooms/components/RoomCapacityForm"
import { type RoomTermSetting } from "@/features/rooms/lib/roomSettings"

type RoomCapacityDialogProps = {
  isOpen: boolean
  /** Without it the dialog adds a new room. */
  isEdit?: boolean
  label: string
  terms: RoomTermSetting[]
  /** Terms the change would drop below their confirmed participants. */
  conflicts?: CapacityConflict[]
  errorMessage?: string
  /** Refused by the server, e.g. a label already used in the event. */
  labelError?: string
  isSaving?: boolean
  onOpenChange?: (isOpen: boolean) => void
  /** Called with valid values only. */
  onSubmit?: (input: RoomInput) => void
}

// Adding and editing a room: availability, base beds and extra beds set
// separately for each term. The form is mounted only while the dialog is open,
// so closing discards the changes; after a refused save the entered values stay
// for a correction or retry.
export function RoomCapacityDialog({
  isOpen,
  isEdit = false,
  label,
  terms,
  conflicts,
  errorMessage,
  labelError,
  isSaving = false,
  onOpenChange,
  onSubmit,
}: RoomCapacityDialogProps) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-11/12 overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Upravit pokoj ${label}` : "Nový pokoj"}</DialogTitle>
          <DialogDescription className="sr-only">
            Označení pokoje a jeho dostupnost, základní lůžka a přistýlky v jednotlivých termínech.
          </DialogDescription>
        </DialogHeader>
        <RoomCapacityForm
          isEdit={isEdit}
          initialLabel={label}
          initialTerms={terms}
          conflicts={conflicts}
          errorMessage={errorMessage}
          serverLabelError={labelError}
          isSaving={isSaving}
          onSubmit={onSubmit}
        />
      </DialogContent>
    </Dialog>
  )
}
