import type { ReactNode } from "react"
import type { TablerIcon } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { PublicShell } from "@/components/PublicShell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export type AudienceBenefit = { icon: TablerIcon; title: string; text: string }

type AudienceLayoutProps = {
  title: string
  lead: string
  /** A decorative illustration from `@/components/Illustrations`, hidden from assistive tech. */
  illustration: ReactNode
  actions: ReactNode
  benefits: AudienceBenefit[]
  /** Static sample of the app with made-up data, never real personal data. */
  demo: ReactNode
  header: ReactNode
  otherAudience: { to: typeof ROUTES.forOrganizers | typeof ROUTES.forParticipants; label: string }
}

/**
 * The shared frame of the presentation pages for one audience, static so they
 * never wait for the API; each page supplies its own copy and demo.
 */
export function AudienceLayout({
  title,
  lead,
  illustration,
  actions,
  benefits,
  demo,
  header,
  otherAudience,
}: AudienceLayoutProps) {
  return (
    <PublicShell header={header}>
      <div
        lang="cs"
        className="flex flex-col gap-14"
      >
        <section className="grid items-center gap-8 md:grid-cols-2">
          <div className="flex flex-col gap-6">
            <h1 className="text-h1 text-balance">{title}</h1>
            <p className="text-lg text-balance text-muted-foreground">{lead}</p>
            <div className="flex flex-col gap-3 sm:flex-row">{actions}</div>
          </div>
          <div className="mx-auto w-full max-w-md">{illustration}</div>
        </section>

        <section
          aria-labelledby="prinosy"
          className="flex flex-col gap-6"
        >
          <h2
            id="prinosy"
            className="text-h2"
          >
            Co v akc.io zvládnete
          </h2>
          <ul className="grid gap-6 sm:grid-cols-2">
            {benefits.map(({ icon: Icon, title: benefitTitle, text }) => (
              <li
                key={benefitTitle}
                className="flex gap-4"
              >
                <Icon
                  aria-hidden
                  className="mt-1 size-6 shrink-0"
                />
                <div>
                  <h3 className="font-semibold">{benefitTitle}</h3>
                  <p className="text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="ukazka"
          className="flex flex-col gap-6"
        >
          <div className="flex flex-wrap items-center gap-3">
            <h2
              id="ukazka"
              className="text-h2"
            >
              Ukázka aplikace
            </h2>
            <Badge variant="outline">Smyšlená data</Badge>
          </div>
          {demo}
        </section>

        <nav
          aria-label="Další stránky"
          className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-6"
        >
          <Button
            asChild
            variant="link"
          >
            <Link to={ROUTES.home}>Úvod</Link>
          </Button>
          <Button
            asChild
            variant="link"
          >
            <Link to={otherAudience.to}>{otherAudience.label}</Link>
          </Button>
        </nav>
      </div>
    </PublicShell>
  )
}
