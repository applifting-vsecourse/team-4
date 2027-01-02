import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"

import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog"

it("closes before the deletion starts and not while it runs", async () => {
  const onOpenChange = vi.fn()
  const user = userEvent.setup()
  const dialog = (isDeleting: boolean) => (
    <ConfirmDeleteDialog
      isOpen
      onOpenChange={onOpenChange}
      title="Odstranit vratku?"
      consequence="Odstraní se jen záznam."
      isDeleting={isDeleting}
    />
  )
  const { rerender } = render(dialog(true))

  await user.keyboard("{Escape}")
  expect(screen.getByRole("button", { name: "Zrušit" })).toBeDisabled()
  expect(onOpenChange).not.toHaveBeenCalled()

  rerender(dialog(false))
  await user.click(screen.getByRole("button", { name: "Zrušit" }))
  expect(onOpenChange).toHaveBeenCalledWith(false)
})
