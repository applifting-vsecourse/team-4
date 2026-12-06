import * as React from "react"

import { cn } from "@/lib/utils"

function Card({
  className,
  padding = "default",
  ...props
}: React.ComponentProps<"div"> & {
  padding?: "default" | "compact" | "none" | "metric" | "summary"
}) {
  return (
    <div
      data-slot="card"
      className={cn(
        "flex flex-col rounded-xl border bg-card text-card-foreground",
        padding === "metric"
          ? "gap-y-2 p-3"
          : padding === "summary"
            ? "gap-0 py-3"
            : padding === "compact"
              ? "gap-3 py-4"
              : padding === "default"
                ? "gap-6 py-6"
                : "gap-6 p-0",
        className,
      )}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6",
        className,
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("leading-none font-semibold", className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn("col-start-2 row-span-2 row-start-1 self-start justify-self-end", className)}
      {...props}
    />
  )
}

function CardContent({
  className,
  padding = "default",
  ...props
}: React.ComponentProps<"div"> & { padding?: "default" | "responsive" }) {
  return (
    <div
      data-slot="card-content"
      className={cn(padding === "responsive" ? "px-4 sm:px-6" : "px-6", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-6 [.border-t]:pt-6", className)}
      {...props}
    />
  )
}

export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent }
