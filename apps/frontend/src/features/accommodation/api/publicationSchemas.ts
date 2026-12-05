import { z } from "zod"

// Whether the room placements of a term are published to its participants, as
// the backend answers it.
export const roomPublicationSchema = z.object({
  isPublished: z.boolean(),
  publishedAt: z.string().datetime({ offset: true }).nullable(),
})

export type RoomPublication = z.infer<typeof roomPublicationSchema>
