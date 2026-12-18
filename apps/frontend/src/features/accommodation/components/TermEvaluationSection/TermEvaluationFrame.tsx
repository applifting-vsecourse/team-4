import type { ReactNode } from "react"

/** A named region without a repeated "Vyhodnocení termínu" heading. */
export function TermEvaluationFrame({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="Vyhodnocení"
      className="space-y-4"
    >
      {children}
    </section>
  )
}
