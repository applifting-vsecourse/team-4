import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"

import { LandingFooter } from "@/features/landing/components/LandingLayout/LandingFooter"

type LandingLayoutProps = {
  header: ReactNode
  children: ReactNode
}

/** The frame of the landing page: a skip link, the header, the main content and the footer. */
export function LandingLayout({ header, children }: LandingLayoutProps) {
  return (
    <div
      lang="cs"
      className="min-h-svh bg-background text-foreground"
    >
      <Button
        asChild
        variant="outline"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
      >
        <a href="#obsah">Přeskočit na obsah</a>
      </Button>

      {header}

      <main
        id="obsah"
        tabIndex={-1}
        className="space-y-20 pb-16 outline-none md:space-y-28 md:pb-24"
      >
        {children}
      </main>

      <LandingFooter />
    </div>
  )
}
