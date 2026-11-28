import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Notice } from "@/components/Notice"
import { Skeleton } from "@/components/ui/skeleton"

import {
  changeFormQueryOptions,
  eventRegistrationQueryOptions,
  registrationChangesQueryOptions,
} from "@/features/registrations/api/eventRegistrationQueryOptions"
import { RegistrationEditor } from "@/features/registrations/components/RegistrationEditor"

type OrganizerRegistrationEditProps = {
  organizationId: string
  eventId: string
  registrationId: string
  /** Leaves the form: "Zrušit", or after the change is saved. */
  onLeave: () => void
}

// Správa akce → Přihlášky → Detail účastníka → Upravit přihlášku (F10-1): the
// organizer edits the registration for the participant in the same form and
// review as the participant's own Úprava přihlášky. Saved at once, without
// approval or the self-service deadline; a waiting request is decided first.
export function OrganizerRegistrationEdit({
  organizationId,
  eventId,
  registrationId,
  onLeave,
}: OrganizerRegistrationEditProps) {
  const detail = useQuery(eventRegistrationQueryOptions(organizationId, eventId, registrationId))
  const form = useQuery(changeFormQueryOptions(organizationId, eventId, registrationId))
  const changes = useQuery(registrationChangesQueryOptions(organizationId, eventId, registrationId))
  // An asked-for reload starts the form again; a background one keeps the edits.
  const [reloads, setReloads] = useState(0)

  const failed = [detail, form, changes].find((query) => query.isError)
  if (failed) {
    return (
      <LoadError
        isRetrying={failed.isFetching}
        onRetry={() => void Promise.all([detail.refetch(), form.refetch(), changes.refetch()])}
      />
    )
  }
  if (!detail.data || !form.data || !changes.data) {
    return (
      <LoadingBlock
        label="Načítání přihlášky"
        className="space-y-4"
      >
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </LoadingBlock>
    )
  }

  if (changes.data.some((change) => change.status === "pending")) {
    return (
      <Notice
        tone="info"
        title="Přihláška má nevyřízenou žádost účastníka o změnu. Nejdřív o ní rozhodněte v detailu přihlášky, pak ji lze upravit."
      />
    )
  }

  const registration = detail.data
  return (
    <RegistrationEditor
      // Only an asked-for reload starts a fresh form: the version changes when the
      // save refetches the detail, and a remount then would drop its success.
      key={reloads}
      target={{ kind: "managed", organizationId, eventId, registrationId }}
      registration={{
        id: registration.id,
        contact: {
          firstName: registration.firstName,
          lastName: registration.lastName,
          email: registration.email,
          phone: registration.phone,
          gender: registration.gender,
          genderOther: registration.genderOther,
        },
        needs: registration.needs,
        terms: registration.terms,
        ...form.data,
      }}
      onReload={() =>
        void Promise.all([detail.refetch(), form.refetch(), changes.refetch()]).then(() =>
          setReloads((n) => n + 1),
        )
      }
      onLeave={onLeave}
    />
  )
}
