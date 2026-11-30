import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

import { ParticipantAwareHeader } from "@/features/participant-access/components/ParticipantAwareHeader"

// Participant pages keep the public navigation and the shared participant account.
export function ParticipantLayout({
  children,
  isWide = false,
}: {
  children: ReactNode
  /** Two columns from lg (the own registration detail): the public pages' width. */
  isWide?: boolean
}) {
  return (
    <>
      <ParticipantAwareHeader />
      <main className="min-h-svh min-w-0">
        <div
          className={cn(
            "mx-auto w-full min-w-0 px-4 py-6 md:py-12",
            isWide ? "max-w-5xl" : "max-w-4xl",
          )}
        >
          {children}
        </div>
      </main>
    </>
  )
}
