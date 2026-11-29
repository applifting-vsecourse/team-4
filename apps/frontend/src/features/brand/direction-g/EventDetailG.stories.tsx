import type { Meta, StoryObj } from "@storybook/react-vite"

import { EventDetailG } from "@/features/brand/direction-g/EventDetailG"
import letniTabor from "@/features/brand/images/letni-tabor.jpg"
import podzimniVikend from "@/features/brand/images/podzimni-vikend.jpg"
import { withDirection } from "@/features/brand/withDirection"

const photos = [
  { src: letniTabor, alt: "Řeka pod skalami u tábořiště" },
  { src: podzimniVikend, alt: "Hřeben nad údolím, kudy vede celodenní výlet" },
  { src: letniTabor, alt: "Les u tábořiště" },
]

const meta = {
  title: "Brand/Směr G/Detail akce",
  component: EventDetailG,
  decorators: [withDirection("g")],
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "desktop", isRotated: false } },
  args: { photos },
} satisfies Meta<typeof EventDetailG>

export default meta

type Story = StoryObj<typeof meta>

/** Registration open, three photos from the organizer on the board. */
export const Desktop: Story = {}

/** Phone at 360 px: the illustration above the title, the action in the sticky bar at the bottom. */
export const Mobil: Story = {
  globals: { viewport: { value: "mobile", isRotated: false } },
}

/** The organizer added no photos: the board is left out, the illustrations carry the page. */
export const BezFotek: Story = {
  name: "Bez fotek",
  args: { photos: [] },
}

/** Registration closed: a notice instead of the action, no sticky bar on a phone. */
export const RegistraceUzavrena: Story = {
  name: "Registrace uzavřená (mobil)",
  args: { registration: "closed" },
  globals: { viewport: { value: "mobile", isRotated: false } },
}

/** Dark mode: neutral black, the illustrations dimmed. */
export const Tmavy: Story = {
  name: "Tmavý režim",
  globals: { theme: "dark" },
}
