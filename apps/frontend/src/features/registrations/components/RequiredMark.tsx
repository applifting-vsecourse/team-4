import { cn } from "@/lib/utils"

// Visual marker of a required field; the form explains it in words, and the
// control itself carries aria-required.
export function RequiredMark({ spacing = "default" }: { spacing?: "default" | "compact" }) {
  return (
    <span
      aria-hidden="true"
      className={cn("text-destructive", spacing === "compact" && "-ml-1")}
    >
      *
    </span>
  )
}
