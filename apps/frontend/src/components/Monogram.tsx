// The akc.io monogram „a.“: a round single-storey a whose stem touches the bowl and the dot of
// akc.io on the same baseline, on a tile in the action colour. Built from circles and one stroke,
// so it stays legible down to a favicon. Its size follows the font size of the wordmark. Alone
// only as a sticker in illustrations; everywhere else with the wordmark through `BrandMark`.
export function Monogram() {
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
