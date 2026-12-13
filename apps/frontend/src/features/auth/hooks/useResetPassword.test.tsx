import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { authKeys } from "@/lib/auth-keys"

import { useResetPassword } from "@/features/auth/hooks/useResetPassword"

const { resetPassword } = vi.hoisted(() => ({ resetPassword: vi.fn() }))

vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: { resetPassword: (...args: unknown[]) => resetPassword(...args) as unknown },
}))

const SESSION = { user: { id: "u1", email: "jana@modrahora.example", name: "Jana" } }

function setup() {
  const queryClient = new QueryClient()
  queryClient.setQueryData(authKeys.session(), SESSION)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { queryClient, ...renderHook(() => useResetPassword(), { wrapper }) }
}

beforeEach(() => {
  resetPassword.mockReset()
})

describe("useResetPassword", () => {
  it("drops the cached session of a user who was signed in during the reset", async () => {
    resetPassword.mockResolvedValue({ error: null })
    const { queryClient, result } = setup()

    await act(() => result.current.mutateAsync({ token: "t", newPassword: "nove-heslo-123" }))

    expect(resetPassword).toHaveBeenCalledWith({ token: "t", newPassword: "nove-heslo-123" })
    expect(queryClient.getQueryData(authKeys.session())).toBeUndefined()
  })

  it("keeps the cached session when the reset is refused", async () => {
    resetPassword.mockResolvedValue({ error: { code: "INVALID_TOKEN" } })
    const { queryClient, result } = setup()

    await act(async () => {
      await expect(
        result.current.mutateAsync({ token: "t", newPassword: "nove-heslo-123" }),
      ).rejects.toThrow()
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(queryClient.getQueryData(authKeys.session())).toEqual(SESSION)
  })
})
