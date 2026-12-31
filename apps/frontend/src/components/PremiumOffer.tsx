import { PremiumDialog } from "@/components/PremiumDialog"
import { Button } from "@/components/ui/button"
import { FREE_LIMIT_TITLES, type FreeLimit } from "@/lib/premiumFeatures"

// The way on from a reached Free limit, as the action of its refusal or usage.
// `secondary` keeps it neutral; an outline button would take an error's red.
export function PremiumOffer({ limit }: { limit: FreeLimit }) {
  return (
    <PremiumDialog
      title={FREE_LIMIT_TITLES[limit]}
      // The refused form or dialog stays as it was, with what was entered.
      shouldOpenNewTab
    >
      <Button
        variant="secondary"
        size="sm"
      >
        Přejít na Premium
      </Button>
    </PremiumDialog>
  )
}
