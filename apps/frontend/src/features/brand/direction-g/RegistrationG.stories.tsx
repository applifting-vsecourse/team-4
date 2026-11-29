import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { RegistrationG } from "@/features/brand/direction-g/RegistrationG"
import { withDirection } from "@/features/brand/withDirection"

const meta = {
  title: "Brand/Směr G/Přihláška",
  component: RegistrationG,
  decorators: [withDirection("g")],
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "desktop", isRotated: false } },
} satisfies Meta<typeof RegistrationG>

export default meta

type Story = StoryObj<typeof meta>

/** Desktop, step 2: terms are done and collapse into one line with „Změnit“. */
export const Desktop: Story = {
  args: { step: 2 },
  play: async ({ canvas }) => {
    // A step name never wraps onto a second line.
    const rail = canvas.getByRole("navigation", { name: "Kroky přihlášky" })
    for (const step of within(rail).getAllByRole("listitem")) {
      await expect(step.scrollHeight).toBeLessThanOrEqual(step.clientHeight)
      const label = step.lastElementChild
      await expect(label?.getClientRects()).toHaveLength(1)
    }
  },
}

/** Phone at 360 px, step 2: the rail becomes the current step's name, „Krok 2 ze 4“ and a progress bar. */
export const Mobil: Story = {
  args: { step: 2 },
  globals: { viewport: { value: "mobile", isRotated: false } },
}

/** Step 1 on a phone: terms with price and capacity. */
export const Krok1: Story = {
  name: "Krok 1 – termíny (mobil)",
  args: { step: 1 },
  globals: { viewport: { value: "mobile", isRotated: false } },
}

/** Step 4: everything filled in, price and conditions before sending. */
export const Krok4: Story = {
  name: "Krok 4 – souhrn",
  args: { step: 4 },
}
