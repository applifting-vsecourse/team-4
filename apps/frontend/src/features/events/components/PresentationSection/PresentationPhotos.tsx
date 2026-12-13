import { useRef } from "react"
import { IconExternalLink, IconPhotoPlus, IconTrash } from "@tabler/icons-react"

import { ROUTES } from "@/app/routes"
import { ActionTooltip } from "@/components/ActionTooltip"
import { FormError } from "@/components/FormError"
import { PendingButton } from "@/components/PendingButton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import {
  MAX_PHOTOS,
  PHOTO_TYPES,
  type PresentationPhoto,
} from "@/features/events/components/PresentationSection/lib/presentationForm"
import { PhotoPreview } from "@/features/events/components/PresentationSection/PhotoPreview"

type PresentationPhotosProps = {
  publicId: string
  isPublished: boolean
  photos: PresentationPhoto[]
  photoError: string | null
  isUploading: boolean
  removingPhotoId: string | null
  onAddPhoto: (file: File) => void
  onRemovePhoto: (photoId: string) => void
}

export function PresentationPhotos({
  publicId,
  isPublished,
  photos,
  photoError,
  isUploading,
  removingPhotoId,
  onAddPhoto,
  onRemovePhoto,
}: PresentationPhotosProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const canAddPhoto = photos.length < MAX_PHOTOS && !isUploading

  return (
    <section
      aria-labelledby="presentation-photos-heading"
      className="space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3
            id="presentation-photos-heading"
            className="text-base font-medium"
          >
            Fotky
          </h3>
          <span className="text-sm text-muted-foreground">
            {photos.length}/{MAX_PHOTOS}
          </span>
        </div>
        {isPublished ? (
          <Button
            asChild
            variant="secondary"
            size="sm"
          >
            <a
              href={ROUTES.publicEvent.replace("$publicId", encodeURIComponent(publicId))}
              target="_blank"
              rel="noreferrer"
            >
              <IconExternalLink aria-hidden />
              Náhled veřejné stránky
            </a>
          </Button>
        ) : null}
      </div>
      <Input
        ref={fileInput}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        className="hidden"
        aria-label="Soubor s fotkou"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (file) onAddPhoto(file)
        }}
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.map((photo, index) => {
          const removeLabel = `Odebrat fotografii ${index + 1}: ${photo.alt}`

          return (
            <li
              key={photo.id}
              className="relative"
            >
              <PhotoPreview photo={photo} />
              <span className="absolute top-2 right-2 rounded-md border border-border/70 bg-background/95 p-0.5 shadow-sm">
                <ActionTooltip label={removeLabel}>
                  <PendingButton
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={removeLabel}
                    isPending={removingPhotoId === photo.id}
                    icon={<IconTrash aria-hidden />}
                    disabled={removingPhotoId !== null}
                    onClick={() => onRemovePhoto(photo.id)}
                  >
                    <span className="sr-only">{removeLabel}</span>
                  </PendingButton>
                </ActionTooltip>
              </span>
            </li>
          )
        })}
        <li className="aspect-video rounded-md border border-dashed border-input bg-muted/20 text-muted-foreground">
          <PendingButton
            type="button"
            variant="ghost"
            className="h-full w-full flex-col whitespace-normal"
            isPending={isUploading}
            icon={
              <IconPhotoPlus
                aria-hidden
                className="size-5"
              />
            }
            disabled={!canAddPhoto}
            onClick={() => fileInput.current?.click()}
          >
            {isUploading ? "Nahrávám…" : "Přidat fotku"}
          </PendingButton>
        </li>
      </ul>
      {photos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Zatím nejsou nahrané žádné fotky.</p>
      ) : null}
      <p className="text-sm text-muted-foreground">
        JPEG, PNG nebo WebP do 5 MB; nejvýše {MAX_PHOTOS} fotky.
      </p>
      {photoError ? <FormError message={photoError} /> : null}
    </section>
  )
}
