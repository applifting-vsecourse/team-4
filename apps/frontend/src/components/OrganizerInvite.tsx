import type { ReactNode } from "react"

import { BrandMark } from "@/components/BrandMark"
import { PeopleIllustration } from "@/components/Illustrations"

type OrganizerInviteProps = {
  /** The panel's heading, an h2. */
  title: string
  headingId: string
  /** Links, e.g. „akc.io pro organizátory“. */
  actions: ReactNode
}

/**
 * The sage panel that closes a public page: the brand, a question for organizers and the people
 * of an event. On the event detail and at the end of the landing page.
 */
export function OrganizerInvite({ title, headingId, actions }: OrganizerInviteProps) {
  return (
    <section
      aria-labelledby={headingId}
      className="grid items-end gap-6 overflow-hidden rounded-3xl bg-secondary px-5 pt-6 text-secondary-foreground sm:px-8 md:grid-cols-2"
    >
      <div className="space-y-4 pb-6 md:pb-8">
        <BrandMark isLarge />
        <h2
          id={headingId}
          className="text-h3 text-balance text-foreground"
        >
          {title}
        </h2>
        <div className="flex flex-wrap gap-3">{actions}</div>
      </div>
      <PeopleIllustration className="max-w-md justify-self-center md:justify-self-end" />
    </section>
  )
}
