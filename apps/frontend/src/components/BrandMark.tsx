import logoUrl from "@/assets/akcio-logo.png"
import { cn } from "@/lib/utils"

// The monogram „a.“ proposed in brand direction G (S5-T03-1, POC): a round single-storey a whose
// stem touches the bowl, and the dot of akc.io sitting on the same baseline, on a tile in the
// primary colour. Built from circles and one stroke, so it stays legible down to 16 px. It takes
// its colours from the theme tokens; its size follows the font size.
export function MonogramMark() {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className="size-[1.8em] shrink-0"
    >
      <rect
        width="32"
        height="32"
        rx="9"
        className="fill-primary"
      />
      <g
        fill="none"
        strokeWidth="3.25"
        strokeLinecap="round"
        className="stroke-primary-foreground"
      >
        <circle
          cx="13"
          cy="16.75"
          r="5.25"
        />
        <path d="M18.25 10.5V22" />
      </g>
      <circle
        cx="23.75"
        cy="21.4"
        r="2.25"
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
