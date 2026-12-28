import { type Ref } from "react"
import { IconArrowRight } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

export function RegisterLink({
  publicId,
  anchorRef,
  isCompact = false,
}: {
  publicId: string
  anchorRef?: Ref<HTMLAnchorElement>
  isCompact?: boolean
}) {
  return (
    <Button
      asChild
      size={isCompact ? "sm" : "lg"}
    >
      <Link
        ref={anchorRef}
        to={ROUTES.publicRegistration}
        params={{ publicId }}
      >
        Vyplnit přihlášku
        <IconArrowRight aria-hidden />
      </Link>
    </Button>
  )
}
