import { useMutation } from "@tanstack/react-query"

import { authClient } from "@/features/auth/lib/auth-client"
import { resetPasswordFailure } from "@/features/auth/lib/auth-errors"

type ResetPasswordInput = {
  token: string
  newPassword: string
}

export function useResetPassword() {
  return useMutation({
    mutationFn: async ({ token, newPassword }: ResetPasswordInput) => {
      const { error } = await authClient.resetPassword({ token, newPassword })
      if (error) throw resetPasswordFailure(error)
    },
  })
}
