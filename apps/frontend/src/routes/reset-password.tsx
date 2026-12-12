import { useState } from "react"
import { createFileRoute, Link } from "@tanstack/react-router"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { AuthLayout } from "@/components/AuthLayout"
import { Notice } from "@/components/Notice"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"

import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm"
import { useResetPassword } from "@/features/auth/hooks/useResetPassword"
import { AuthFailure } from "@/features/auth/lib/auth-errors"
import { ParticipantAwareHeader } from "@/features/participant-access/components/ParticipantAwareHeader"

const searchSchema = z.object({
  token: z.string().optional(),
  error: z.string().optional(),
})

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
  validateSearch: searchSchema,
})

function ResetPasswordPage() {
  const { token, error } = Route.useSearch()
  const reset = useResetPassword()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isRefused, setIsRefused] = useState(false)
  const isLinkInvalid = isRefused || !token || Boolean(error)

  const handleSubmit = async ({ password }: { password: string }) => {
    if (!token) return
    setErrorMessage(null)
    try {
      await reset.mutateAsync({ token, newPassword: password })
    } catch (error) {
      if (error instanceof AuthFailure && error.code === "INVALID_RESET_LINK") {
        setIsRefused(true)
        return
      }
      setErrorMessage(error instanceof Error ? error.message : "Heslo se nepodařilo změnit.")
    }
  }

  return (
    <>
      <Seo title="Nové heslo" />
      <AuthLayout
        header={<ParticipantAwareHeader />}
        title="Nové heslo"
        description="Zvolte si nové heslo k účtu organizátora."
        footer={
          <Link
            to={ROUTES.login}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Zpět na přihlášení
          </Link>
        }
      >
        {reset.isSuccess ? (
          <div className="space-y-4">
            <Notice
              tone="success"
              role="status"
              title="Heslo je změněné"
            >
              Nyní se můžete přihlásit novým heslem.
            </Notice>
            <Button
              asChild
              size="lg"
              className="w-full max-w-sm"
            >
              <Link to={ROUTES.login}>Přihlásit se</Link>
            </Button>
          </div>
        ) : isLinkInvalid ? (
          <div className="space-y-4">
            <Notice
              tone="error"
              title="Odkaz je neplatný nebo vypršel"
            >
              Odkaz pro obnovu hesla jde použít jen jednou a platí 1 hodinu. Vyžádejte si nový.
            </Notice>
            <Button
              asChild
              size="lg"
              className="w-full max-w-sm"
            >
              <Link to={ROUTES.forgotPassword}>Vyžádat nový odkaz</Link>
            </Button>
          </div>
        ) : (
          <ResetPasswordForm
            isLoading={reset.isPending}
            errorMessage={errorMessage}
            onSubmit={handleSubmit}
          />
        )}
      </AuthLayout>
    </>
  )
}
