import { useMutation } from "@tanstack/react-query"

import { authClient } from "@/features/auth/lib/auth-client"
import { requestPasswordResetFailure } from "@/features/auth/lib/auth-errors"

export function useRequestPasswordReset() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { error } = await authClient.requestPasswordReset({ email })
      if (error) throw requestPasswordResetFailure()
    },
  })
}
