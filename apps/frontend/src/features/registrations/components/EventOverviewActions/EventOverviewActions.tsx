import { type ReactNode } from "react"

/** Without summary data, tasks still precede optional recommendations. */
export function EventOverviewActions({ toDo, tips }: { toDo?: ReactNode; tips: ReactNode }) {
  const shouldShowToDo = Boolean(toDo)
  const shouldShowTips = Boolean(tips)

  return (
    <div className="flex w-full flex-col items-start gap-4">
      {shouldShowToDo ? (
        <div className="w-full min-w-0">{toDo}</div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Úkoly k vyřízení se zobrazí po otevření přihlašování.
        </p>
      )}
      {shouldShowTips ? <div className="w-full min-w-0">{tips}</div> : null}
    </div>
  )
}
