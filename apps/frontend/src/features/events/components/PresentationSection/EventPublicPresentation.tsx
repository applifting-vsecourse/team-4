import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, type FieldErrors } from "react-hook-form"

import { FormError } from "@/components/FormError"
import { PendingButton } from "@/components/PendingButton"
import { Card, CardContent } from "@/components/ui/card"
import { CollapsibleSection } from "@/components/ui/collapsible-section"
import { Form } from "@/components/ui/form"

import { type PresentationInput } from "@/features/events/api/eventSchemas"
import {
  presentationSchema,
  type PresentationField,
  type PresentationFormValues,
  type PresentationPhoto,
} from "@/features/events/components/PresentationSection/lib/presentationForm"
import { PresentationAboutFields } from "@/features/events/components/PresentationSection/PresentationAboutFields"
import { PresentationPhotos } from "@/features/events/components/PresentationSection/PresentationPhotos"
import { PublicContactFields } from "@/features/events/components/PresentationSection/PublicContactFields"

export type EventPublicPresentationProps = {
  publicId: string
  isPublished: boolean
  initialValues: PresentationFormValues
  photos: PresentationPhoto[]
  /** Server-side rejections shown at their fields. */
  fieldErrors?: Partial<Record<PresentationField, string>>
  isSaving?: boolean
  errorMessage?: string | null
  photoError?: string | null
  isUploading?: boolean
  removingPhotoId?: string | null
  onSubmit: (input: PresentationInput) => void | Promise<void>
  onAddPhoto: (file: File) => void
  onRemovePhoto: (photoId: string) => void
}

// The values stay filled in after a failed save, so it can be fixed or repeated.
export function EventPublicPresentation({
  publicId,
  isPublished,
  initialValues,
  photos,
  fieldErrors,
  isSaving = false,
  errorMessage = null,
  photoError = null,
  isUploading = false,
  removingPhotoId = null,
  onSubmit,
  onAddPhoto,
  onRemovePhoto,
}: EventPublicPresentationProps) {
  // The parent keeps the refusals in state, so the object only changes with a new refusal.
  const refused = useMemo<FieldErrors<PresentationFormValues> | undefined>(
    () =>
      fieldErrors
        ? Object.fromEntries(
            Object.entries(fieldErrors).map(([field, message]) => [
              field,
              { type: "server", message },
            ]),
          )
        : undefined,
    [fieldErrors],
  )
  // `values` follows the saved values and resets only when their content
  // changes, so a refetch with the same data keeps what is typed.
  const form = useForm<PresentationFormValues>({
    resolver: zodResolver(presentationSchema),
    defaultValues: initialValues,
    values: initialValues,
    errors: refused,
  })

  const submit = (values: PresentationFormValues) => onSubmit(values)

  return (
    <CollapsibleSection
      headingId="public-presentation-heading"
      title="Veřejná prezentace"
      alwaysOpen
    >
      <Card>
        <CardContent>
          <div className="space-y-5">
            <PresentationPhotos
              publicId={publicId}
              isPublished={isPublished}
              photos={photos}
              photoError={photoError}
              isUploading={isUploading}
              removingPhotoId={removingPhotoId}
              onAddPhoto={onAddPhoto}
              onRemovePhoto={onRemovePhoto}
            />

            <Form {...form}>
              <form
                noValidate
                aria-label="Veřejná prezentace"
                onSubmit={form.handleSubmit(submit)}
                className="space-y-4"
              >
                <div className="grid items-start gap-6 lg:grid-cols-2">
                  <PresentationAboutFields control={form.control} />

                  <PublicContactFields control={form.control} />
                </div>

                {errorMessage ? <FormError message={errorMessage} /> : null}
                <div className="flex flex-wrap items-center justify-end gap-3">
                  {!form.formState.isDirty && !isSaving ? (
                    <p className="text-sm text-muted-foreground">Žádné neuložené změny</p>
                  ) : null}
                  <PendingButton
                    type="submit"
                    isPending={isSaving}
                    disabled={!form.formState.isDirty}
                  >
                    {isSaving ? "Ukládám…" : "Uložit"}
                  </PendingButton>
                </div>
              </form>
            </Form>
          </div>
        </CardContent>
      </Card>
    </CollapsibleSection>
  )
}
