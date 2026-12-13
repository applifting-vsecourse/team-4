import { useMutation, useQueryClient } from "@tanstack/react-query"

import { authClient } from "@/features/auth/lib/auth-client"
import { resetPasswordFailure } from "@/features/auth/lib/auth-errors"

type ResetPasswordInput = {
  token: string
  newPassword: string
}

export function useResetPassword() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ token, newPassword }: ResetPasswordInput) => {
      const { error } = await authClient.resetPassword({ token, newPassword })
      if (error) throw resetPasswordFailure(error)
    },
    // The reset ends the account's server sessions; a cached session would
    // still send the login page on to the organizations.
    onSuccess: () => queryClient.clear(),
  })
}
