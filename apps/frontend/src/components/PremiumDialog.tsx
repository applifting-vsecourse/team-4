import type { ReactNode } from "react"
import { IconCheck } from "@tabler/icons-react"
import { Link, useParams } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  PREMIUM_FEATURE_NAMES,
  type PremiumFeature,
  type PremiumSection,
} from "@/lib/premiumFeatures"

type PremiumDialogProps = {
  /** The locked feature the organizer asked for. */
  feature: PremiumFeature
  /** The event's page Tarif a platby leads back to. */
  section: PremiumSection
  /** The control that opens the dialog; focus returns to it on close. */
  children: ReactNode
}

// Opening or closing it changes no plan. „Vybrat tarif“ leads to the
// organization's Tarif a platby in this tab and keeps the event and section,
// so the way back survives the payment.
export function PremiumDialog({ feature, section, children }: PremiumDialogProps) {
  const { organizationId, eventId } = useParams({ strict: false })
  if (!organizationId || !eventId) return null
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{PREMIUM_FEATURE_NAMES[feature]} jsou součástí Premium</DialogTitle>
          <DialogDescription>Premium odemyká pro všechny akce organizace:</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2">
          {Object.values(PREMIUM_FEATURE_NAMES).map((name) => (
            <li
              key={name}
              className="flex items-center gap-2"
            >
              <IconCheck
                aria-hidden
                className="size-4 shrink-0 text-success"
              />
              {name}
            </li>
          ))}
        </ul>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Teď ne</Button>
          </DialogClose>
          <Button asChild>
            <Link
              to={ROUTES.organizationSettings}
              params={{ organizationId }}
              search={{ eventId, section }}
            >
              Vybrat tarif
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
