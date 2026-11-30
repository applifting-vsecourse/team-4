import { useEffect } from "react"
import { IconLoader2 } from "@tabler/icons-react"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/Seo"

import { MagicLinkRequest } from "@/features/participant-access/components/MagicLinkRequest"
import { ParticipantLayout } from "@/features/participant-access/components/ParticipantLayout"
import { useOpenSession } from "@/features/participant-access/hooks/useOpenSession"

// Where the link in the e-mail lands. Opening it exchanges the token for the
// session once; the page never shows private data itself. A link from an
// update e-mail goes on to the registration it is about (F10-1).
export const Route = createFileRoute("/my-registrations/verify")({
  validateSearch: z.object({
    token: z.string().optional(),
    registration: z.string().uuid().optional().catch(undefined),
  }),
  component: VerifyPage,
})

const INVALID_LINK =
  "Odkaz už není platný: byl použit, vypršel nebo není správný. Vyžádejte si nový."

function VerifyPage() {
  const { token, registration } = Route.useSearch()
  const navigate = useNavigate()
  const status = useOpenSession(token)

  useEffect(() => {
    if (status !== "opened") return
    void (registration
      ? navigate({
          to: ROUTES.myRegistration,
          params: { registrationId: registration },
          replace: true,
        })
      : navigate({ to: ROUTES.myRegistrations, replace: true }))
  }, [status, navigate, registration])

  const isFailed = status === "failed"

  return (
    <>
      <Seo title="Přihlášení k přihláškám" />
      <ParticipantLayout>
        <div className="mx-auto w-full max-w-md">
          {isFailed ? (
            <MagicLinkRequest
              notice={INVALID_LINK}
              registrationId={registration}
            />
          ) : (
            <div
              role="status"
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <IconLoader2 className="size-4 animate-spin" />
              Ověřujeme váš odkaz…
            </div>
          )}
        </div>
      </ParticipantLayout>
    </>
  )
}
