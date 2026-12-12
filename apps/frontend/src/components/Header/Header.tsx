import type { ReactNode } from "react"

import { HeaderLogo } from "@/components/Header/HeaderLogo"
import { HeaderNavigation } from "@/components/Header/HeaderNavigation"
import { MobileMenu } from "@/components/Header/MobileMenu"
import { ThemeSwitcher } from "@/components/Header/ThemeSwitcher"

type HeaderProps = {
  /** Passed as a slot so the shared header does not import account features. */
  account?: ReactNode
  isAccountLoading?: boolean
  /** Published event details and forms belong to the catalog despite their separate URLs. */
  isCatalogActive?: boolean
}

/** The same navigation on every public, participant and organizer sign-in page. */
export function Header({
  account,
  isAccountLoading = false,
  isCatalogActive = false,
}: HeaderProps) {
  return (
    <header
      data-slot="public-header"
      className="sticky top-0 z-40 border-b border-border bg-card text-card-foreground"
    >
      <div className="mx-auto flex w-full max-w-280 items-center justify-between gap-3 px-4 py-4 md:px-8">
        <div className="flex items-center gap-3">
          <HeaderLogo />
          <HeaderNavigation isCatalogActive={isCatalogActive} />
        </div>
        <div className="flex items-center gap-2">
          <HeaderNavigation isAccess />
          <div className="hidden lg:block">
            <ThemeSwitcher />
          </div>
          <div className="flex size-10 shrink-0 items-center justify-center">
            {account ??
              (isAccountLoading ? (
                <span
                  role="status"
                  aria-label="Načítání účtu"
                />
              ) : null)}
          </div>
          <MobileMenu isCatalogActive={isCatalogActive} />
        </div>
      </div>
    </header>
  )
}
