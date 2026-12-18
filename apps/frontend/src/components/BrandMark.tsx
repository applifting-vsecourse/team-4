import { Monogram } from "@/components/Monogram"
import { cn } from "@/lib/utils"

// Decorative: the "akc.io" text next to it is the accessible name.
export function BrandMark({ isLarge = false }: { isLarge?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-[0.5em] font-sans font-medium tracking-normal whitespace-nowrap",
        isLarge ? "text-xl" : "text-sm",
      )}
    >
      <Monogram />
      {/* Align the visible letters with the icon, compensating for the font's line-box metrics. */}
      <span className="translate-y-[0.08em] leading-none">akc.io</span>
    </span>
  )
}
