import { useState } from "react"
import { createFileRoute, Link, redirect } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { AuthLayout } from "@/components/AuthLayout"
import { Notice } from "@/components/Notice"
import { Seo } from "@/components/Seo"

import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions"
import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm"
import { useRequestPasswordReset } from "@/features/auth/hooks/useRequestPasswordReset"
import { ParticipantAwareHeader } from "@/features/participant-access/components/ParticipantAwareHeader"

export const Route = createFileRoute("/forgot-password")({
  component: ForgotPasswordPage,
  loader: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(authSessionQueryOptions())
    if (!session) return
    throw redirect({ to: ROUTES.organizations })
  },
})

function ForgotPasswordPage() {
  const request = useRequestPasswordReset()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleSubmit = async ({ email }: { email: string }) => {
    setErrorMessage(null)
    try {
      await request.mutateAsync(email)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Žádost se nepodařilo odeslat.")
    }
  }

  return (
    <>
      <Seo title="Obnovení hesla" />
      <AuthLayout
        header={<ParticipantAwareHeader />}
        title="Obnovení hesla"
        description="Zadejte e-mail účtu. Pošleme vám odkaz pro nastavení nového hesla."
        footer={
          <Link
            to={ROUTES.login}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Zpět na přihlášení
          </Link>
        }
      >
        {request.isSuccess ? (
          <Notice
            tone="success"
            role="status"
            title="Žádost je odeslána"
          >
            Pokud k tomuto e-mailu existuje účet, poslali jsme na něj odkaz pro obnovu hesla. Odkaz
            platí 1 hodinu.
          </Notice>
        ) : (
          <ForgotPasswordForm
            isLoading={request.isPending}
            errorMessage={errorMessage}
            onSubmit={handleSubmit}
          />
        )}
      </AuthLayout>
    </>
  )
}
