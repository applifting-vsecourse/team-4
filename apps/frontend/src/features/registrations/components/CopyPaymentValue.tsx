import { IconCopy } from "@tabler/icons-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

export function CopyPaymentValue({
  label,
  value,
  successMessage,
}: {
  label: string
  value: string
  successMessage: string
}) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(successMessage)
    } catch {
      toast.error(`${label} se nepodařilo zkopírovat.`)
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      className="min-h-11 min-w-11"
      aria-label={`Zkopírovat ${label.toLocaleLowerCase("cs-CZ")}`}
      onClick={() => void copy()}
    >
      <IconCopy aria-hidden />
    </Button>
  )
}
