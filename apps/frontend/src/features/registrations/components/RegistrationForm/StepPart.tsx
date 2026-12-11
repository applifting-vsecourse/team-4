import type { ReactNode } from "react"

/** A titled part of a step, e.g. the questions and the needs of „Doplňující údaje“. */
export function StepPart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="space-y-6"
    >
      <h3 className="text-base font-medium">{title}</h3>
      {children}
    </section>
  )
}
