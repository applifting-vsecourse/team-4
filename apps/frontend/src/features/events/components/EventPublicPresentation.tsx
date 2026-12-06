import { useMemo, useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { IconExternalLink, IconPhotoOff, IconPhotoPlus, IconTrash } from "@tabler/icons-react"
import { useForm, type FieldErrors } from "react-hook-form"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { ActionTooltip } from "@/components/ActionTooltip"
import { FormError } from "@/components/FormError"
import { PendingButton } from "@/components/PendingButton"
import { RequiredMark } from "@/components/RequiredMark"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CollapsibleSection } from "@/components/ui/collapsible-section"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { toE164 } from "@/lib/phone"

import { type PresentationInput, type PublicContact } from "@/features/events/api/eventSchemas"

// Správa akce → Nastavení → Veřejná prezentace (F55).

export const MAX_PHOTOS = 4
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"]

const PHONE_MESSAGE = "Zadejte telefon s mezinárodní předvolbou, např. +420 777 123 456."

const schema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Vyplňte popis.")
    .max(5000, "Popis může mít nejvýše 5000 znaků."),
  conditions: z.string().trim().max(2000, "Podmínky mohou mít nejvýše 2000 znaků."),
  contactName: z.string().trim().max(200, "Jméno může mít nejvýše 200 znaků."),
  contactEmail: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || z.string().email().safeParse(value).success,
      "Zadejte platný e-mail.",
    )
    .max(320, "E-mail může mít nejvýše 320 znaků."),
  contactPhone: z
    .string()
    .trim()
    .refine((value) => value === "" || toE164(value) !== null, PHONE_MESSAGE),
})

export type PresentationFormValues = z.infer<typeof schema>
export type PresentationField = keyof PresentationFormValues

export const toPresentationValues = (event: {
  description: string
  conditions: string
  contact: PublicContact | null
}): PresentationFormValues => ({
  description: event.description,
  conditions: event.conditions,
  contactName: event.contact?.name ?? "",
  contactEmail: event.contact?.email ?? "",
  contactPhone: event.contact?.phone ?? "",
})

export type PresentationPhoto = {
  id: string
  alt: string
  /** `undefined` while loading, `null` when it could not be loaded. */
  src: string | null | undefined
}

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
    resolver: zodResolver(schema),
    defaultValues: initialValues,
    values: initialValues,
    errors: refused,
  })
  const fileInput = useRef<HTMLInputElement>(null)

  const submit = (values: PresentationFormValues) => onSubmit(values)

  const canAddPhoto = photos.length < MAX_PHOTOS && !isUploading

  return (
    <CollapsibleSection
      headingId="public-presentation-heading"
      title="Veřejná prezentace"
      alwaysOpen
    >
      <Card>
        <CardContent>
          <div className="space-y-5">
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

            <Form {...form}>
              <form
                noValidate
                aria-label="Veřejná prezentace"
                onSubmit={form.handleSubmit(submit)}
                className="space-y-4"
              >
                <div className="grid items-start gap-6 lg:grid-cols-2">
                  <section
                    aria-labelledby="presentation-about-heading"
                    className="space-y-4"
                  >
                    <h3
                      id="presentation-about-heading"
                      className="text-base font-medium"
                    >
                      O akci
                    </h3>
                    <FormField
                      control={form.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Popis akce <RequiredMark spacing="compact" />
                          </FormLabel>
                          <FormControl>
                            <Textarea
                              rows={5}
                              placeholder="Popište program a průběh akce."
                              maxLength={5000}
                              aria-required="true"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage className="min-h-0" />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="conditions"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Podmínky účasti</FormLabel>
                          <FormDescription>
                            Každou podmínku napište na samostatný řádek.
                          </FormDescription>
                          <FormControl>
                            <Textarea
                              rows={3}
                              placeholder="Např. věk účastníků 11 až 15 let."
                              maxLength={2000}
                              aria-required="false"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage className="min-h-0" />
                        </FormItem>
                      )}
                    />
                  </section>

                  <section
                    aria-labelledby="public-contact-heading"
                    className="space-y-4"
                  >
                    <h3
                      id="public-contact-heading"
                      className="text-base font-medium"
                    >
                      Veřejný kontakt
                    </h3>
                    <div className="space-y-4">
                      <FormField
                        control={form.control}
                        name="contactName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Jméno nebo název</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Jan Novák"
                                autoComplete="off"
                                aria-required="false"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage className="min-h-0" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="contactEmail"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>E-mail</FormLabel>
                            <FormControl>
                              <Input
                                type="email"
                                autoComplete="off"
                                placeholder="jan.novak@example.cz"
                                aria-required="false"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage className="min-h-0" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="contactPhone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Telefon</FormLabel>
                            <FormControl>
                              <Input
                                type="tel"
                                inputMode="tel"
                                autoComplete="off"
                                placeholder="+420 777 123 456"
                                aria-required="false"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage className="min-h-0" />
                          </FormItem>
                        )}
                      />
                    </div>
                  </section>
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

// Never a broken image: a placeholder while loading and when loading failed.
function PhotoPreview({ photo }: { photo: PresentationPhoto }) {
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
