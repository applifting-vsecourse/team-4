import logoUrl from "@/assets/akcio-logo.png"
import { cn } from "@/lib/utils"

// The monogram „a.“ proposed in brand direction G (S5-T03-1, POC): a two-storey a with the dot of
// akc.io on a tile in the primary colour. It takes its colours from the theme tokens.
function MonogramMark() {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className="size-[1.8em] shrink-0"
    >
      <rect
        width="32"
        height="32"
        rx="8"
        className="fill-primary"
      />
      <g
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary-foreground"
      >
        <path d="M9 11C10.3 9.4 12 8.5 14.2 8.5C17 8.5 18.5 10.1 18.5 12.7V22.8" />
        <path d="M18.5 15.5H13.6C10.7 15.5 8.8 17.1 8.8 19.5C8.8 21.8 10.6 23.3 13 23.3C15.6 23.3 17.6 21.7 18.5 19.5" />
      </g>
      <circle
        cx="23.4"
        cy="22.6"
        r="2"
        className="fill-primary-foreground"
      />
    </svg>
  )
}

// Decorative: the "akc.io" text next to it is the accessible name.
export function BrandMark({
  isLarge = false,
  mark = "default",
}: {
  isLarge?: boolean
  /** `monogram` is the proposal of brand direction G; the app keeps `default`. */
  mark?: "default" | "monogram"
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-[0.5em] font-sans font-medium tracking-normal whitespace-nowrap",
        isLarge ? "text-xl" : "text-sm",
      )}
    >
      {mark === "monogram" ? (
        <MonogramMark />
      ) : (
        <img
          src={logoUrl}
          alt=""
          width={36}
          height={36}
          className="size-[1.8em] shrink-0"
        />
      )}
      {/* Align the visible letters with the icon, compensating for the font's line-box metrics. */}
      <span className="translate-y-[0.08em] leading-none">akc.io</span>
    </span>
  )
}
