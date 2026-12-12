import { formatCalendarRange } from "@/lib/date"

export type ListTerm = {
  id: string
  label: string
  startDate: string
  endDate: string
  capacity?: number
}

export function TermBandContent({ term, summary }: { term: ListTerm; summary: string }) {
  return (
    <span className="flex w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <span className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-semibold text-foreground">{term.label}</span>
        <span className="text-xs font-normal text-muted-foreground">
          {formatCalendarRange(term.startDate, term.endDate)}
        </span>
      </span>
      <span className="text-xs font-normal text-muted-foreground">{summary}</span>
    </span>
  )
}
