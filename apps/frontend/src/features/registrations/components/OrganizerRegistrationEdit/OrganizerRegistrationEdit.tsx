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
import {
  PENDING_REQUEST,
  PendingRequestLink,
} from "@/features/registrations/components/PendingRequestLink"
import { RegistrationEditor } from "@/features/registrations/components/RegistrationEditor/RegistrationEditor"
import { RoommateWishesCard } from "@/features/registrations/components/RoommateWishesCard/RoommateWishesCard"

type OrganizerRegistrationEditProps = {
  organizationId: string
  eventId: string
  registrationId: string
  /** Leaves the form: "Zrušit", or after the change is saved. */
  onLeave: () => void
}

// The organizer edits the registration for the participant in the same form and
// review as the participant's own Úprava přihlášky. Saved at once, without
// approval or the self-service deadline; a waiting request is decided first,
// while the form keeps what was entered.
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

  const queries = [detail, form, changes]
  const failed = queries.find((query) => query.isError)
  const retry = () => void Promise.all([detail.refetch(), form.refetch(), changes.refetch()])
  if (!detail.data || !form.data || !changes.data) {
    return failed ? (
      <LoadError
        isRetrying={failed.isFetching}
        onRetry={retry}
      />
    ) : (
      <LoadingBlock
        label="Načítání přihlášky"
        className="space-y-4"
      >
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </LoadingBlock>
    )
  }

  const target = { kind: "managed", organizationId, eventId, registrationId } as const
  // A request that arrives while the form is open blocks saving, never the
  // edits: the form stays with every value and term selection.
  const hasPendingRequest = changes.data.some((change) => change.status === "pending")
  const registration = detail.data
  return (
    <div className="space-y-6">
      {failed ? (
        // A failed background refresh: the form and its values stay.
        <LoadError
          title="Přihlášku se nepodařilo obnovit"
          shownFrom={Math.min(...queries.map((query) => query.dataUpdatedAt))}
          isRetrying={failed.isFetching}
          onRetry={retry}
        />
      ) : null}
      <RegistrationEditor
        // Only an asked-for reload starts a fresh form; a background update
        // keeps the edits and the version they were opened on.
        key={reloads}
        target={target}
        blocker={
          hasPendingRequest ? (
            <Notice
              tone="warning"
              title="Přihláška má nevyřízenou žádost účastníka o změnu"
            >
              <p>{PENDING_REQUEST.managed}</p>
              <PendingRequestLink target={target} />
            </Notice>
          ) : undefined
        }
        registration={{
          id: registration.id,
          version: registration.version,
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
        accommodationContent={({ selectedIds, onSelectedIdsChange }) =>
          registration.terms.some((term) => term.status === "confirmed") ? (
            <section aria-label="Přání na spolubydlící">
              <RoommateWishesCard
                registrationId={registrationId}
                organizerScope={{ organizationId, eventId }}
                isInsideChange
                selectedIds={selectedIds}
                onSelectedIdsChange={onSelectedIdsChange}
              />
            </section>
          ) : (
            <p className="text-sm text-muted-foreground">
              Spolubydlící lze upravit při potvrzené účasti.
            </p>
          )
        }
        onReload={() =>
          void Promise.all([detail.refetch(), form.refetch(), changes.refetch()]).then(() =>
            setReloads((n) => n + 1),
          )
        }
        onLeave={onLeave}
      />
    </div>
  )
}
