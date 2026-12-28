import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, type FieldErrors } from "react-hook-form"
import { z } from "zod"

import { FormError } from "@/components/FormError"
import { PendingButton } from "@/components/PendingButton"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Zadejte název organizace.")
    .max(200, "Název může mít nejvýše 200 znaků."),
})

type FormValues = z.infer<typeof schema>

type OrganizationFormProps = {
  isLoading: boolean
  errorMessage?: string | null
  /** Server-side rejection of the name (duplicate), shown at the field. */
  nameError?: OrganizationNameError | null
  onSubmit: (values: FormValues) => void | Promise<void>
}

/** A new object for every refusal, so a repeated one is shown and focused again. */
export type OrganizationNameError = { message: string }

// The name stays filled in after a failed attempt: the form is never reset.
export function OrganizationForm({
  isLoading,
  errorMessage,
  nameError,
  onSubmit,
}: OrganizationFormProps) {
  // The page keeps the refusal in state, so the object only changes with a new
  // refusal; each new one is shown and focused at the name.
  const refused = useMemo<FieldErrors<FormValues> | undefined>(
    () => (nameError ? { name: { type: "server", message: nameError.message } } : undefined),
    [nameError],
  )
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "" },
    errors: refused,
  })

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
      >
        {errorMessage ? <FormError message={errorMessage} /> : null}

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Název organizace</FormLabel>
              <FormControl>
                <Input
                  placeholder="např. Spolek Podlesí"
                  autoComplete="organization"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <PendingButton
          type="submit"
          size="lg"
          className="w-full max-w-sm"
          isPending={isLoading}
        >
          Založit organizaci
        </PendingButton>
      </form>
    </Form>
  )
}
