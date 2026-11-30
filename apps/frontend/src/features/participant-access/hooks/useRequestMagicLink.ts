import { useMutation } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { magicLinkRequestedSchema } from "@/features/participant-access/api/participantSchemas"

/**
 * The answer is the same for every e-mail, so success says nothing about the
 * e-mail. With `registrationId` the link opens that registration after sign-in.
 */
export function useRequestMagicLink(registrationId?: string) {
  return useMutation({
    mutationFn: async (email: string) =>
      magicLinkRequestedSchema.parse(
        await api.post("participant/magic-links", { json: { email, registrationId } }).json(),
      ),
  })
}
