import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { RefreshButton } from "@/components/RefreshButton"

type DetailToolbarProps = {
  isRefreshing: boolean
  onRefresh: () => void
}

export function DetailToolbar({ isRefreshing, onRefresh }: DetailToolbarProps) {
  return (
    <div className="flex flex-nowrap items-center justify-between gap-2 md:gap-4">
      <BackLink to={ROUTES.myRegistrations}>Moje přihlášky</BackLink>
      <div className="flex flex-wrap items-center gap-2">
        <RefreshButton
          isRefreshing={isRefreshing}
          onRefresh={onRefresh}
        />
      </div>
    </div>
  )
}
