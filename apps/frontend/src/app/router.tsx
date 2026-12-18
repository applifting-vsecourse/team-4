import { createAppRouter } from "@/app/createAppRouter"
import { queryClient } from "@/config/react-query"

export const router = createAppRouter({ queryClient })

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
