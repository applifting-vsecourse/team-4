import { Badge } from "@/components/ui/badge"

import { type QueueMoveEntry } from "@/features/accommodation/components/TermEvaluationSection/MoveInQueueDialog/QueueMoveDialog"

export function QueueOrderList({
  title,
  entries,
  movedId,
}: {
  title: string
  entries: QueueMoveEntry[]
  movedId: string
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <ol className="list-decimal space-y-1 pl-6 text-sm">
        {entries.map((entry) => (
          <li key={entry.id}>
            <span className="inline-flex flex-wrap items-center gap-2">
              {entry.label}
              {entry.id === movedId ? <Badge variant="outline">Přesouvá se</Badge> : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
