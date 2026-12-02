import type { ComponentProps, ReactNode } from "react"

import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export type AccommodationTermTabsProps = {
  variant?: ComponentProps<typeof Tabs>["variant"]
  terms: { id: string; label: string }[]
  selectedTermId: string
  onSelectTerm?: (termId: string) => void
  contentClassName?: string
  /** The content of the selected term. */
  children: ReactNode
}

// Ubytování: the terms of the event as tabs, with the selected term's room
// proposal, placements and roommate wishes below, under one selection (#26).
export function AccommodationTermTabs({
  terms,
  selectedTermId,
  onSelectTerm,
  contentClassName,
  children,
  variant = "line",
}: AccommodationTermTabsProps) {
  const list = (
    <TabsList
      aria-label="Termín"
      className="w-max min-w-full"
    >
      {terms.map((term) => (
        <TabsTrigger
          key={term.id}
          value={term.id}
        >
          {term.label}
        </TabsTrigger>
      ))}
    </TabsList>
  )
  return (
    <Tabs
      variant={variant}
      value={selectedTermId}
      onValueChange={onSelectTerm}
    >
      {variant === "attached" ? (
        list
      ) : (
        <HorizontalOverflowViewport>{list}</HorizontalOverflowViewport>
      )}
      <TabsContent
        value={selectedTermId}
        className={contentClassName}
      >
        {children}
      </TabsContent>
    </Tabs>
  )
}
