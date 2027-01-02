import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { TableCell } from "@/components/ui/table"

import { useSetBoarded } from "@/features/transport/hooks/useSetBoarded"
import { type Boarding } from "@/features/transport/lib/boarding"

type BoardingCellProps = {
  organizationId: string
  eventId: string
  boarding: Boarding
  name: string
  isBoarded: boolean
}

// The boarding mark of one traveller. It sits outside the row's link, so
// ticking never opens the registration. The box shows only what is saved:
// while saving it is disabled, and a failed save keeps the previous state,
// marked invalid, until the next attempt. The label gives a finger a larger
// target than the box.
export function BoardingCell({
  organizationId,
  eventId,
  boarding,
  name,
  isBoarded,
}: BoardingCellProps) {
  const save = useSetBoarded(organizationId, eventId)

  return (
    <TableCell>
      <Label className="min-h-10 min-w-10">
        <Checkbox
          checked={isBoarded}
          disabled={save.isPending}
          aria-invalid={save.isError || undefined}
          aria-busy={save.isPending || undefined}
          onCheckedChange={(checked) => save.mutate({ boarding, isBoarded: checked === true })}
        />
        <span className="sr-only">Nastoupil – {name}</span>
      </Label>
    </TableCell>
  )
}
