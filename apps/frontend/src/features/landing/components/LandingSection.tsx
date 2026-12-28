import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

import { LANDING_WRAP } from "@/features/landing/lib/landingLayout"

type LandingSectionProps = {
  /** Anchor for links that land on the section; it clears the sticky header. */
  id?: string
  /** Unique on the page; the section is labelled by its heading. */
  headingId: string
  title: string
  eyebrow?: string
  /** Text and a way on beside the heading, below it on small screens. */
  aside?: ReactNode
  children: ReactNode
}

/** One block of the landing page under an `h2`. */
export function LandingSection({
  id,
  headingId,
  title,
  eyebrow,
  aside,
  children,
}: LandingSectionProps) {
  const heading = (
    <div className={aside ? "space-y-3" : "mb-10 max-w-2xl space-y-3"}>
      {eyebrow ? <p className="text-sm font-medium text-muted-foreground">{eyebrow}</p> : null}
      <h2
        id={headingId}
        className={cn("text-4xl text-balance md:text-5xl", aside && "max-w-xl")}
      >
        {title}
      </h2>
    </div>
  )

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn(LANDING_WRAP, id && "scroll-mt-24")}
    >
      {aside ? (
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          {heading}
          <div className="flex max-w-sm flex-col items-start gap-4">{aside}</div>
        </div>
      ) : (
        heading
      )}
      {children}
    </section>
  )
}
