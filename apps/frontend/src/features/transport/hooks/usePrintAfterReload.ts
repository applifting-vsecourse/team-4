import { useEffect, useRef, useState } from "react"

type ReloadableQuery = {
  refetch: () => Promise<unknown>
  dataUpdatedAt: number
  errorUpdatedAt: number
}

/**
 * Prints once the list has been loaded again, so the printout and the time it
 * states are current. A failed reload still prints the list as last loaded,
 * dated by that load; the section shows the failure.
 */
export function usePrintAfterReload({ refetch, dataUpdatedAt, errorUpdatedAt }: ReloadableQuery) {
  const requestedAt = useRef<number | null>(null)
  const [isPreparing, setPreparing] = useState(false)

  useEffect(() => {
    // After the commit of the reload's answer, so the printout already shows it.
    const at = requestedAt.current
    if (at === null || (dataUpdatedAt < at && errorUpdatedAt < at)) return
    requestedAt.current = null
    window.print()
  }, [dataUpdatedAt, errorUpdatedAt])

  return {
    isPreparing,
    print: async () => {
      requestedAt.current = Date.now()
      setPreparing(true)
      await refetch()
      setPreparing(false)
    },
  }
}
