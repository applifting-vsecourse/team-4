import type { ComponentProps } from "react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type AccountAvatarButtonProps = Omit<
  ComponentProps<typeof Button>,
  "variant" | "size" | "asChild"
> & {
  initials: string
}

/** One circular account trigger for participant and organizer menus. */
export function AccountAvatarButton({
  initials,
  children,
  className,
  ...props
}: AccountAvatarButtonProps) {
  return (
    <Button
      {...props}
      variant="ghost"
      size="icon"
      className={cn("relative rounded-full", className)}
    >
      <Avatar aria-hidden>
        <AvatarFallback className="text-foreground">{initials}</AvatarFallback>
      </Avatar>
      {children}
    </Button>
  )
}
