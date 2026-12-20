import { IconCheck, IconX } from "@tabler/icons-react"

/** A check or a cross; the words stay available to assistive technology. */
export function PlanMark({ isIncluded }: { isIncluded: boolean }) {
  const Icon = isIncluded ? IconCheck : IconX
  return (
    <span className="mx-auto flex w-20 justify-center">
      <Icon
        aria-hidden
        className={isIncluded ? "text-success" : "text-destructive"}
      />
      <span className="sr-only">{isIncluded ? "Ano" : "Ne"}</span>
    </span>
  )
}
