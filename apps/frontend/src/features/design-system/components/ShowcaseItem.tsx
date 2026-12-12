import type { ReactNode } from "react"

type ShowcaseItemProps = {
  label: string
  children: ReactNode
}

export function ShowcaseItem({ label, children }: ShowcaseItemProps) {
  return (
    <div className="min-w-0 space-y-2">
      <p className="font-mono text-xs text-muted-foreground">{label}</p>
      {children}
    </div>
  )
}
