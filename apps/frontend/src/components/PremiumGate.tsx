import type { ReactNode } from "react"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { PremiumLock } from "@/components/PremiumLock"
import { Skeleton } from "@/components/ui/skeleton"
import type { PremiumAccess, PremiumFeature, PremiumSection } from "@/lib/premiumFeatures"

type PremiumGateProps = {
  access: PremiumAccess
  onRetry: () => void
  feature: PremiumFeature
  section: PremiumSection
  /** The Premium part, rendered only while the plan allows it. */
  children: ReactNode
}

// A Premium part of a page: shown with Premium, locked in Free. While the
// plan loads or fails to, neither the part nor the lock is shown.
export function PremiumGate({ access, onRetry, feature, section, children }: PremiumGateProps) {
  if (access === "allowed") return children
  if (access === "locked") {
    return (
      <PremiumLock
        feature={feature}
        section={section}
      />
    )
  }
  if (access === "error") {
    return (
      <LoadError
        title="Tarif akce se nepodařilo načíst"
        onRetry={onRetry}
      />
    )
  }
  return (
    <LoadingBlock label="Načítám tarif akce">
      <Skeleton className="h-24 w-full" />
    </LoadingBlock>
  )
}
