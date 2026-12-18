import { IconMail, IconPhone } from "@tabler/icons-react"

import { OrganizerIllustration } from "@/components/Illustrations"
import { PageSection } from "@/components/PageSection"
import { Card, CardContent } from "@/components/ui/card"

export type PublicEventContact = { name: string | null; email: string | null; phone?: string }

export function ContactCard({ contact }: { contact: PublicEventContact }) {
  return (
    <Card>
      <CardContent>
        <PageSection title="Kontakt na organizátora">
          <div className="flex items-start gap-4">
            <OrganizerIllustration />
            <ul className="min-w-0 space-y-2 text-sm">
              {contact.name ? (
                <li className="font-semibold wrap-break-word">{contact.name}</li>
              ) : null}
              {contact.email ? (
                <li className="flex items-start gap-2">
                  <IconMail
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0"
                  />
                  <a
                    href={`mailto:${contact.email}`}
                    className="wrap-anywhere underline underline-offset-4"
                  >
                    {contact.email}
                  </a>
                </li>
              ) : null}
              {contact.phone ? (
                <li className="flex items-start gap-2">
                  <IconPhone
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0"
                  />
                  <a
                    href={`tel:${contact.phone.replaceAll(" ", "")}`}
                    className="underline underline-offset-4"
                  >
                    {contact.phone}
                  </a>
                </li>
              ) : null}
            </ul>
          </div>
        </PageSection>
      </CardContent>
    </Card>
  )
}
