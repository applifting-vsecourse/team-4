"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

type TableProps = React.ComponentProps<"table"> & {
  /** Names the scrollable table region for keyboard and screen-reader users. */
  containerLabel?: string
  /** Optional keyboard behavior for the focusable horizontal scroll region. */
  containerOnKeyDown?: React.KeyboardEventHandler<HTMLDivElement>
}

function Table({ className, containerLabel, containerOnKeyDown, ...props }: TableProps) {
  return (
    <div
      data-slot="table-container"
      role={containerLabel ? "region" : undefined}
      aria-label={containerLabel}
      tabIndex={containerLabel ? 0 : undefined}
      onKeyDown={containerOnKeyDown}
      className={cn(
        "relative w-full overflow-x-auto rounded-md border border-border bg-card",
        containerLabel && "focus-visible:outline-2 focus-visible:outline-ring",
      )}
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom bg-card text-sm", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      data-variant="muted"
      className={cn("[&_th]:bg-muted [&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("border-t bg-transparent font-semibold [&>tr]:last:border-b-0", className)}
      {...props}
    />
  )
}

function TableRow({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"tr"> & { variant?: "default" | "static" | "termGroup" }) {
  return (
    <tr
      data-slot="table-row"
      data-variant={variant}
      className={cn(
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        variant === "static" && "hover:bg-transparent",
        variant === "termGroup" && "border-t border-border hover:bg-transparent",
        className,
      )}
      {...props}
    />
  )
}

function TableHead({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"th"> & { variant?: "default" | "termBand" }) {
  return (
    <th
      data-slot="table-head"
      data-variant={variant}
      className={cn(
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground first:pl-4 last:pr-4 [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-0.5",
        variant === "termBand" && "border-y border-border bg-muted whitespace-normal",
        className,
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle whitespace-nowrap first:pl-4 last:pr-4 [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-0.5",
        className,
      )}
      {...props}
    />
  )
}

function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption }
