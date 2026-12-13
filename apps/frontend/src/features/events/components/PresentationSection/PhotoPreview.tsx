import { IconPhotoOff } from "@tabler/icons-react"

import { Skeleton } from "@/components/ui/skeleton"

import { type PresentationPhoto } from "@/features/events/components/PresentationSection/lib/presentationForm"

// Never a broken image: a placeholder while loading and when loading failed.
export function PhotoPreview({ photo }: { photo: PresentationPhoto }) {
  if (photo.src === undefined) return <Skeleton className="aspect-video w-full" />
  if (photo.src === null) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-md bg-muted">
        <IconPhotoOff
          aria-label="Fotku se nepodařilo načíst"
          className="size-6 text-muted-foreground"
        />
      </div>
    )
  }
  return (
    <img
      src={photo.src}
      alt={photo.alt}
      className="aspect-video w-full rounded-md object-cover"
    />
  )
}
