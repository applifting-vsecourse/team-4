import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { isPremiumRequired } from "@/lib/apiError"
import type { PremiumAccess, PremiumFeature } from "@/lib/premiumFeatures"

import { eventPlanQueryOptions, planKeys } from "@/features/plans/api/planQueryOptions"

/**
 * Whether the event may use a Premium feature now. A page opened while
 * Premium ran learns that it ended from a refused request (403
 * `premium_required`): the plan reloads and the page locks.
 */
export function usePremiumAccess(
  organizationId: string,
  eventId: string,
  feature: PremiumFeature,
): { access: PremiumAccess; retry: () => void } {
  const queryClient = useQueryClient()
  const plan = useQuery(eventPlanQueryOptions(organizationId, eventId))

  useEffect(() => {
    const reload = (error: unknown) => {
      if (!isPremiumRequired(error)) return
      void queryClient.invalidateQueries({ queryKey: planKeys.event(organizationId, eventId) })
    }
    const queries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") reload(event.action.error)
    })
    const mutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") reload(event.action.error)
    })
    return () => {
      queries()
      mutations()
    }
  }, [queryClient, organizationId, eventId])

  const access: PremiumAccess = plan.data
    ? plan.data.features.includes(feature)
      ? "allowed"
      : "locked"
    : plan.isError
      ? "error"
      : "pending"
  return { access, retry: () => void plan.refetch() }
}
