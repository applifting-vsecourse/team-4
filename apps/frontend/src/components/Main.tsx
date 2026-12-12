import type { ReactNode } from "react"

import { WithinMain } from "@/components/WithinMain"

/** The page's <main>; content inside knows it already has one. */
export function Main({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <main className={className}>
      <WithinMain>{children}</WithinMain>
    </main>
  )
}
