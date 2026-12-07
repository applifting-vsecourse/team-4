import * as React from "react"
import { Tabs as TabsPrimitive } from "radix-ui"

import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"

import "./tabs.css"

import { cn } from "@/lib/utils"

type TabsVariant = "line" | "attached"
type TabsMobileVariant = "panel" | "flush"
type TabsMobileTabStyle = "attached" | "quiet"
const TabsVariantContext = React.createContext<TabsVariant>("line")

function Tabs({
  className,
  orientation = "horizontal",
  variant = "line",
  mobileVariant = "panel",
  mobileTabStyle = "attached",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root> & {
  variant?: TabsVariant
  /** Keep attached content edge-to-edge on narrow screens. */
  mobileVariant?: TabsMobileVariant
  /** Use unconnected, softly selected triggers in a flushed mobile tab row. */
  mobileTabStyle?: TabsMobileTabStyle
}) {
  return (
    <TabsVariantContext.Provider value={orientation === "horizontal" ? variant : "line"}>
      <TabsPrimitive.Root
        data-slot="tabs"
        data-orientation={orientation}
        data-variant={orientation === "horizontal" ? variant : "line"}
        data-mobile-variant={
          orientation === "horizontal" && variant === "attached" ? mobileVariant : undefined
        }
        data-mobile-tab-style={
          orientation === "horizontal" && variant === "attached" ? mobileTabStyle : undefined
        }
        orientation={orientation}
        className={cn("group/tabs flex gap-2 data-[orientation=horizontal]:flex-col", className)}
        {...props}
      />
    </TabsVariantContext.Provider>
  )
}

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  const variant = React.useContext(TabsVariantContext)

  const list = (
    <TabsPrimitive.List
      data-variant={variant}
      data-slot="tabs-list"
      className={cn(
        "flex shrink-0 gap-1 data-[orientation=horizontal]:overflow-x-auto data-[orientation=horizontal]:border-b data-[orientation=vertical]:flex-col data-[orientation=vertical]:border-e",
        className,
      )}
      {...props}
    />
  )
  return variant === "attached" ? (
    <div data-slot="tabs-navigation">
      <HorizontalOverflowViewport>{list}</HorizontalOverflowViewport>
    </div>
  ) : (
    list
  )
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const variant = React.useContext(TabsVariantContext)
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      data-variant={variant}
      className={cn(
        "relative inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-t-md px-3 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground group-data-[orientation=vertical]/tabs:justify-start hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50 data-[state=active]:bg-card data-[state=active]:text-card-foreground [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
        "after:absolute after:bg-foreground after:opacity-0 data-[orientation=horizontal]:after:inset-x-0 data-[orientation=horizontal]:after:bottom-0 data-[orientation=horizontal]:after:h-0.5 data-[orientation=vertical]:after:inset-y-0 data-[orientation=vertical]:after:end-0 data-[orientation=vertical]:after:w-0.5 data-[state=active]:after:opacity-100 dark:after:bg-primary",
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  const variant = React.useContext(TabsVariantContext)
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      data-variant={variant}
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
