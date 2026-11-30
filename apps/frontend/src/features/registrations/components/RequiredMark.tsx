// Visual marker of a required field; the form explains it in words, and the
// control itself carries aria-required.
export function RequiredMark() {
  return (
    <span
      aria-hidden="true"
      className="text-destructive"
    >
      *
    </span>
  )
}
