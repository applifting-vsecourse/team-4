import { type Ref } from "react"
import { type TablerIcon } from "@tabler/icons-react"

import { EventThingsIllustration } from "@/components/Illustrations"
import { Notice } from "@/components/Notice"

import {
  type PublicEventDetailProps,
  type PublicEventRegistrationStatus,
} from "@/features/public-events/components/PublicEventDetail/PublicEventDetail"
import { RegisterLink } from "@/features/public-events/components/PublicEventDetail/RegisterLink"
import { priceLabel } from "@/features/public-events/lib/priceLabel"

const STATUS_MESSAGES: Record<Exclude<PublicEventRegistrationStatus, "open">, string> = {
  "not-open": "Registrace zatím není otevřená",
  closed: "Registrace je uzavřená",
  "no-terms": "Zatím se nelze přihlásit",
}

export function Hero({
  publicId,
  name,
  organizationName,
  facts,
  priceFrom,
  registrationStatus,
  originalActionRef,
}: Pick<PublicEventDetailProps, "publicId" | "name" | "organizationName" | "priceFrom"> & {
  facts: { icon: TablerIcon; text: string }[]
  registrationStatus: PublicEventRegistrationStatus
  originalActionRef: Ref<HTMLAnchorElement>
}) {
  return (
    <div className="grid overflow-hidden rounded-3xl bg-card text-card-foreground shadow-sm md:grid-cols-2">
      <div className="h-40 sm:h-56 md:order-last md:h-auto md:min-h-96">
        <EventThingsIllustration />
      </div>
      <div className="min-w-0 space-y-5 p-5 sm:p-8 md:self-center">
        <div className="space-y-2">
          <p className="text-sm font-medium wrap-break-word text-muted-foreground">
            {organizationName}
          </p>
          <h1 className="text-h1 text-balance wrap-break-word">{name}</h1>
        </div>
        <ul className="flex flex-wrap gap-2 text-sm">
          {facts.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex min-w-0 items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-secondary-foreground"
            >
              <Icon
                aria-hidden
                className="size-4 shrink-0"
              />
              <span className="min-w-0 wrap-break-word">{text}</span>
            </li>
          ))}
        </ul>
        {registrationStatus === "open" ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <RegisterLink
              publicId={publicId}
              anchorRef={originalActionRef}
            />
            {priceFrom ? (
              <p className="font-mono text-lg font-semibold">{priceLabel(priceFrom)}</p>
            ) : null}
          </div>
        ) : (
          <Notice
            tone="info"
            title={STATUS_MESSAGES[registrationStatus]}
          />
        )}
      </div>
    </div>
  )
}
