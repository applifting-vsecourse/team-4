import type { ReactNode } from "react"

import { Card, CardContent } from "@/components/ui/card"

type AuthLayoutProps = {
  title: string
  description: string
  children: ReactNode
  footer: ReactNode
  header: ReactNode
}

/**
 * Sign-in / sign-up pages keep the app chrome and use the same card surface as
 * the participant's magic-link sign-in. A participant can already be signed in
 * while opening organizer access, so the page supplies the shared account header.
 */
export function AuthLayout({ title, description, children, footer, header }: AuthLayoutProps) {
  return (
    <>
      {header}
      <main className="min-h-svh">
        <section className="mx-auto w-full max-w-md px-4 py-12 md:py-16">
          <Card>
            <CardContent>
              <div className="space-y-6">
                <header className="space-y-2">
                  <h1 className="text-h2">{title}</h1>
                  <p className="text-sm text-muted-foreground">{description}</p>
                </header>

                <div>{children}</div>

                <p className="text-sm text-muted-foreground">{footer}</p>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>
    </>
  )
}
