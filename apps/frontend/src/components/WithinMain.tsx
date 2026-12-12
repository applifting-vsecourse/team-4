import type { ReactNode } from "react"

import { WithinMainContext } from "@/hooks/useWithinMain"

/** Content of a <main> rendered elsewhere, e.g. by a layout's `Main`. */
export function WithinMain({ children }: { children: ReactNode }) {
  return <WithinMainContext.Provider value>{children}</WithinMainContext.Provider>
}
