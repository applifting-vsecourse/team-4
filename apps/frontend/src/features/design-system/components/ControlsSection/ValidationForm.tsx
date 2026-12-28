import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field } from "@/components/ui/field"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const schema = z.object({
  firstName: z.string().trim().min(1, "Vyplňte jméno"),
  email: z.string().trim().min(1, "Vyplňte e-mail").email("Zadejte platný e-mail"),
  term: z.string().min(1, "Vyberte turnus"),
  consent: z.boolean().refine((isChecked) => isChecked, "Bez souhlasu nelze přihlášku odeslat"),
})

type FormValues = z.infer<typeof schema>

const defaultValues: FormValues = {
  firstName: "",
  email: "",
  term: "",
  consent: false,
}

export function ValidationForm() {
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues })

  return (
    <Form {...form}>
      <form
        noValidate
        className="max-w-md space-y-4"
        onSubmit={form.handleSubmit(() => {
          toast.success("Přihláška odeslána")
        })}
      >
        <FormField
          control={form.control}
          name="firstName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Jméno</FormLabel>
              <FormControl>
                <Input
                  autoComplete="given-name"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>E-mail</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  {...field}
                />
              </FormControl>
              <FormDescription>Pošleme na něj potvrzení a platební údaje.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="term"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Turnus</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Vyberte turnus" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="1">1. turnus · 5.–12. 7. · 4 500 Kč</SelectItem>
                  <SelectItem value="2">2. turnus · 12.–19. 7. · 4 500 Kč</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="consent"
          render={({ field }) => (
            <FormItem>
              <Field orientation="horizontal">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                </FormControl>
                <FormLabel>Souhlasím se zpracováním osobních údajů</FormLabel>
              </Field>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Odeslat přihlášku</Button>
      </form>
    </Form>
  )
}
