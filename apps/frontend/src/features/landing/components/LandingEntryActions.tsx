import { IconArrowRight } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

/** The way in for both audiences: organizing an event, or finding one. */
export function LandingEntryActions({ size }: { size?: "lg" }) {
  return (
    <>
      <Button
        asChild
        size={size}
      >
        <Link to={ROUTES.login}>
          Chci pořádat akci
          <IconArrowRight aria-hidden />
        </Link>
      </Button>
      <Button
        asChild
        size={size}
        variant="outline"
      >
        <Link to={ROUTES.catalog}>Hledám akci</Link>
      </Button>
    </>
  )
}
