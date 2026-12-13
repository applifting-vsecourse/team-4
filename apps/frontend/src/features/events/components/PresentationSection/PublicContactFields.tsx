import { type Control } from "react-hook-form"

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import { type PresentationFormValues } from "@/features/events/components/PresentationSection/lib/presentationForm"

export function PublicContactFields({ control }: { control: Control<PresentationFormValues> }) {
  return (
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
          control={control}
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
          control={control}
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
          control={control}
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
  )
}
