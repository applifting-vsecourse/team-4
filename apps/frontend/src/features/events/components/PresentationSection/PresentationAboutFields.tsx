import { type Control } from "react-hook-form"

import { RequiredMark } from "@/components/RequiredMark"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"

import { type PresentationFormValues } from "@/features/events/components/PresentationSection/lib/presentationForm"

export function PresentationAboutFields({ control }: { control: Control<PresentationFormValues> }) {
  return (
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
        control={control}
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
        control={control}
        name="conditions"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Podmínky účasti</FormLabel>
            <FormDescription>Každou podmínku napište na samostatný řádek.</FormDescription>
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
  )
}
