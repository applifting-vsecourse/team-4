import type { ReactNode } from "react"

import { EventThingsIllustration } from "@/components/Illustrations"
import { cn } from "@/lib/utils"

import { LANDING_WRAP } from "@/features/landing/lib/landingLayout"

// The illustration and these kinds fit every kind of event, not only camps.
const EVENT_KINDS = ["Tábory", "Kurzy", "Soustředění", "Víkendovky", "Workshopy"]

type LandingHeroProps = {
  eyebrow: string
  title: string
  lead: string
  actions: ReactNode
}

/** The opening block of the landing page, with the page's only `h1`. */
export function LandingHero({ eyebrow, title, lead, actions }: LandingHeroProps) {
  return (
    <section
      aria-labelledby="uvod-nadpis"
      className={cn(LANDING_WRAP, "pt-6 md:pt-10")}
    >
      <div className="grid overflow-hidden rounded-3xl bg-card text-card-foreground shadow-sm md:grid-cols-2">
        <div className="h-48 sm:h-64 md:order-last md:h-auto md:min-h-112">
          <EventThingsIllustration />
        </div>
        <div className="space-y-6 p-6 sm:p-10 md:self-center">
          <p className="text-sm font-medium text-muted-foreground">{eyebrow}</p>
          <h1
            id="uvod-nadpis"
            className="text-5xl text-balance md:text-6xl"
          >
            {title}
          </h1>
          <p className="max-w-xl text-lg text-balance">{lead}</p>
          <div className="flex flex-wrap gap-3">{actions}</div>
          <ul
            aria-label="Pro jaké akce"
            className="flex flex-wrap gap-2 text-sm"
          >
            {EVENT_KINDS.map((kind) => (
              <li
                key={kind}
                className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground"
              >
                {kind}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
