import { useMutation, useQueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { economyKeys, economyPath } from "@/features/economy/api/economyQueryOptions"
import { expenseSchema } from "@/features/economy/api/economySchemas"

export type ExpenseFields = {
  name: string
  amountMinor: number
  /** `yyyy-MM-dd`. */
  paidOn: string
  note: string | null
}

type ExpenseChange =
  | { kind: "create"; input: ExpenseFields & { submissionKey: string } }
  | { kind: "update"; expenseId: string; input: ExpenseFields }
  | { kind: "delete"; expenseId: string }

/**
 * Adds, changes or removes a paid expense. The overview is read again from the
 * server afterwards, so the list and the sums always match the stored records.
 */
export function useSaveExpense(organizationId: string, eventId: string) {
  const queryClient = useQueryClient()
  const base = `${economyPath(organizationId, eventId)}/expenses`
  return useMutation({
    mutationFn: async (change: ExpenseChange) => {
      if (change.kind === "delete") {
        await api.delete(`${base}/${change.expenseId}`)
        return null
      }
      const request =
        change.kind === "create"
          ? api.post(base, { json: change.input })
          : api.put(`${base}/${change.expenseId}`, { json: change.input })
      return expenseSchema.parse(await request.json())
    },
    // A refusal means the shown list is old, so it reloads after one too.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: economyKeys.event(organizationId, eventId) }),
  })
}
