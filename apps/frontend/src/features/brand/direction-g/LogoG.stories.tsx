import type { Meta, StoryObj } from "@storybook/react-vite"

import { LogoG } from "@/features/brand/direction-g/LogoG"
import { withDirection } from "@/features/brand/withDirection"

const meta = {
  title: "Brand/Směr G/Logo",
  component: LogoG,
  decorators: [withDirection("g")],
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "desktop", isRotated: false } },
} satisfies Meta<typeof LogoG>

export default meta

type Story = StoryObj<typeof meta>

/** The lockup on the page and in the top bar, and the monogram from a large tile to a favicon. */
export const Výchozí: Story = {}

/** The same in the dark theme, where the tile turns light green. */
export const Tmavé: Story = {
  name: "Tmavé",
  globals: { theme: "dark" },
}
