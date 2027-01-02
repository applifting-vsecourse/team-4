import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"

import { publicationQueryOptions } from "@/features/accommodation/api/publicationQueryOptions"
import { useSetPublication } from "@/features/accommodation/hooks/useSetPublication"

/** Whether the participants of the term see their rooms, and the change of it. */
export function useTermPublication(organizationId: string, eventId: string, termId: string) {
  const publication = useQuery(publicationQueryOptions(organizationId, eventId, termId))
  const save = useSetPublication(organizationId, eventId)
  const setPublished = (isPublished: boolean) =>
    save.mutate(
      { termId, isPublished },
      {
        onSuccess: () =>
          toast.success(
            isPublished
              ? "Rozdělení je zveřejněné účastníkům."
              : "Zveřejnění rozdělení je zrušené.",
          ),
        onError: () => toast.error("Zveřejnění se nepodařilo změnit. Zkuste to prosím znovu."),
      },
    )
  return { publication, setPublished, isSaving: save.isPending }
}
