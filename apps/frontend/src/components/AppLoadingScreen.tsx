import { IconLoader2 } from "@tabler/icons-react"

export function AppLoadingScreen() {
  return (
    <div className="grid min-h-svh place-content-center">
      <IconLoader2 className="size-8 animate-spin text-muted-foreground" />
    </div>
  )
}
