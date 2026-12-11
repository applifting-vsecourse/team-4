import { BrandMark } from "@/components/BrandMark"
import { cn } from "@/lib/utils"

import { LANDING_WRAP } from "@/features/landing/lib/landingLayout"

// Placeholders until the contact details and legal texts are delivered.
const FOOTER_PLACEHOLDERS = ["Kontakt", "Ochrana osobních údajů", "Podmínky použití"]

export function LandingFooter() {
  return (
    <footer>
      <div
        className={cn(
          LANDING_WRAP,
          "flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between",
        )}
      >
        <div className="flex flex-col gap-1.5">
          <BrandMark />
          <p className="text-xs text-muted-foreground">© 2026 akc.io</p>
        </div>
        <ul className="flex flex-col gap-2 text-sm md:flex-row md:gap-6">
          {FOOTER_PLACEHOLDERS.map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ul>
      </div>
    </footer>
  )
}
