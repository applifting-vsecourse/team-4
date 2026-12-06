import type { ReactNode } from "react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

type OverviewStatisticsCardProps = {
  title: string
  summary: ReactNode
  children: ReactNode
}

/** Shared summary and visualization bands keep the four statistics cards aligned. */
export function OverviewStatisticsCard({ title, summary, children }: OverviewStatisticsCardProps) {
  return (
    <Card
      padding="compact"
      className="h-full"
    >
      <CardHeader className="-mt-4">
        <div className="pt-4">
          <CardTitle>{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="-mb-4 flex min-h-40 flex-1 flex-col">
        <div className="flex flex-1 flex-col gap-2 pb-4">
          <div className="min-h-8 text-sm text-muted-foreground">{summary}</div>
          <div className="flex min-h-32 flex-1 flex-col">{children}</div>
        </div>
      </CardContent>
    </Card>
  )
}
