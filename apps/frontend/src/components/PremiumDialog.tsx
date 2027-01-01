import type { ReactNode } from "react"
import { IconCheck, IconExternalLink } from "@tabler/icons-react"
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
import { PREMIUM_FEATURE_NAMES, type PremiumSection } from "@/lib/premiumFeatures"

type PremiumDialogProps = {
  /** Why Premium is offered: the locked feature or the reached Free limit. */
  title: string
  /** The event's page Tarif a platby leads back to. */
  section?: PremiumSection
  /**
   * Opens Tarif a platby in a new tab, for an offer made from a refused form
   * or dialog, which then keeps what was entered.
   */
  shouldOpenNewTab?: boolean
  /** The control that opens the dialog; focus returns to it on close. */
  children: ReactNode
}

const BENEFITS = [
  "Akce a potvrzení účastníci bez limitů Free",
  ...Object.values(PREMIUM_FEATURE_NAMES),
]

// Opening or closing it changes no plan. „Vybrat tarif“ leads to the
// organization's Tarif a platby and keeps the event and section, so the way
// back survives the payment.
export function PremiumDialog({
  title,
  section,
  shouldOpenNewTab = false,
  children,
}: PremiumDialogProps) {
  const { organizationId, eventId } = useParams({ strict: false })
  if (!organizationId) return null
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Premium odemyká pro všechny akce organizace:</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2">
          {BENEFITS.map((name) => (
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
              search={eventId ? { eventId, section } : {}}
              target={shouldOpenNewTab ? "_blank" : undefined}
            >
              {shouldOpenNewTab ? <IconExternalLink aria-hidden /> : null}
              Vybrat tarif
              {shouldOpenNewTab ? <span className="sr-only"> (otevře se v novém okně)</span> : null}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
