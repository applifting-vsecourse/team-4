import { IconLock } from "@tabler/icons-react"

import { Notice } from "@/components/Notice"
import { PremiumDialog } from "@/components/PremiumDialog"
import { Button } from "@/components/ui/button"
import {
  PREMIUM_FEATURE_NAMES,
  type PremiumFeature,
  type PremiumSection,
} from "@/lib/premiumFeatures"

type PremiumLockProps = {
  feature: PremiumFeature
  section: PremiumSection
}

// A Premium part in its usual place while the organization is in Free: a
// state, not a failed load, so it is a status rather than an alert.
export function PremiumLock({ feature, section }: PremiumLockProps) {
  return (
    <Notice
      tone="info"
      icon={IconLock}
      role="status"
      title={`${PREMIUM_FEATURE_NAMES[feature]} jsou součástí Premium`}
    >
      <div className="pt-2">
        <PremiumDialog
          feature={feature}
          section={section}
        >
          <Button
            variant="outline"
            size="sm"
          >
            Odemknout Premium
          </Button>
        </PremiumDialog>
      </div>
    </Notice>
  )
}
