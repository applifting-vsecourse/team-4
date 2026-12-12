import { type ReactNode } from "react"
import { IconCalendar } from "@tabler/icons-react"

import { AspectRatio } from "@/components/ui/aspect-ratio"

// Decorative: the event name in the heading is the card's accessible name.
// The overlay sits in the top-right corner, under the card link that takes its clicks.
export function EventImage({
  imageUrl,
  overlay,
}: {
  imageUrl: string | null
  overlay?: ReactNode
}) {
  return (
    <div className="relative overflow-hidden rounded-t-xl">
      <AspectRatio ratio={16 / 9}>
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center bg-muted">
            <IconCalendar
              aria-hidden
              className="size-12 text-muted-foreground"
            />
          </div>
        )}
      </AspectRatio>
      {overlay ? <div className="pointer-events-none absolute top-3 right-3">{overlay}</div> : null}
    </div>
  )
}
