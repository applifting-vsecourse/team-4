import { useEffect } from "react"
import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, useRouterState } from "@tanstack/react-router"
import { z } from "zod"

import { Seo } from "@/components/Seo"

import { ParticipantRoomPlacements } from "@/features/accommodation/components/ParticipantRoomPlacements/ParticipantRoomPlacements"
import { participantSessionQueryOptions } from "@/features/participant-access/api/participantQueryOptions"
import { MagicLinkRequest } from "@/features/participant-access/components/MagicLinkRequest"
import { ParticipantLayout } from "@/features/participant-access/components/ParticipantLayout"
import { ParticipantSessionEnded } from "@/features/participant-access/components/ParticipantSessionEnded"
import { ParticipantTermProgrammes } from "@/features/programme/components/ParticipantTermProgrammes/ParticipantTermProgrammes"
import { ParticipantRegistrationDetail } from "@/features/registrations/components/ParticipantRegistrationDetail/ParticipantRegistrationDetail"
import {
  PARTICIPANT_REGISTRATION_TABS,
  participantRegistrationTabForHash,
} from "@/features/registrations/lib/participantRegistrationTabs"

// Detail of one own registration. Reading is bound to the verified session on
// the server; without one the visitor can ask for a new link.
export const Route = createFileRoute("/my-registrations/$registrationId")({
  validateSearch: z.object({
    tab: z.enum(PARTICIPANT_REGISTRATION_TABS).optional().catch(undefined),
    term: z.string().optional().catch(undefined),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(participantSessionQueryOptions()),
  component: MyRegistrationPage,
})

function MyRegistrationPage() {
  const { registrationId } = Route.useParams()
  const { tab, term } = Route.useSearch()
  const navigate = Route.useNavigate()
  const hash = useRouterState({ select: (state) => state.location.hash })
  const anchor = hash.replace(/^#/, "")
  const activeTab = participantRegistrationTabForHash(hash) ?? tab ?? "stay"
  const { data: participant } = useSuspenseQuery(participantSessionQueryOptions())

  useEffect(() => {
    // Old section links carry only a hash. Select their tab in-place, preserving
    // the anchor; normalize the default too, without adding a Back step.
    if (participant && tab !== activeTab) {
      void navigate({
        search: (previous) => ({ ...previous, tab: activeTab }),
        hash: anchor,
        resetScroll: false,
        replace: true,
      })
    }
  }, [activeTab, anchor, navigate, participant, tab])

  if (!participant) {
    return (
      <>
        <Seo title="Moje přihlášky" />
        <ParticipantLayout>
          <div className="mx-auto w-full max-w-md">
            {/* The new link comes back to this registration. */}
            <MagicLinkRequest registrationId={registrationId} />
          </div>
        </ParticipantLayout>
      </>
    )
  }

  return (
    <>
      <Seo title="Detail přihlášky" />
      <ParticipantLayout isWide>
        <ParticipantRegistrationDetail
          registrationId={registrationId}
          sessionEnded={<ParticipantSessionEnded />}
          activeTab={activeTab}
          selectedProgrammeTermId={term}
          onTabChange={(nextTab, programmeTermId) => {
            void navigate({
              search: (previous) => ({
                ...previous,
                tab: nextTab,
                ...(nextTab === "program" && programmeTermId ? { term: programmeTermId } : {}),
              }),
              hash: "",
              resetScroll: false,
            })
          }}
          onProgrammeTermChange={(termId, options) => {
            void navigate({
              search: (previous) => ({ ...previous, tab: "program", term: termId }),
              hash: "",
              resetScroll: false,
              replace: options?.replace,
            })
          }}
          renderProgramme={(registration, termId) => {
            const selectedTerm = registration.terms.find(
              (registrationTerm) => registrationTerm.termId === termId,
            )
            if (!selectedTerm || selectedTerm.status === "cancelled") return null

            return (
              <ParticipantTermProgrammes
                registrationId={registration.id}
                term={{
                  termId: selectedTerm.termId,
                  label: selectedTerm.label,
                  status: selectedTerm.status,
                }}
              />
            )
          }}
          // Rooms are only for confirmed terms (S4-02).
          renderRooms={(registration, termId) => {
            const confirmedTermIds = registration.terms.flatMap((term) =>
              term.status === "confirmed" ? [term.termId] : [],
            )
            return confirmedTermIds.length > 0 ? (
              <ParticipantRoomPlacements
                registrationId={registration.id}
                confirmedTermIds={confirmedTermIds}
                termId={termId}
                compact
              />
            ) : null
          }}
        />
      </ParticipantLayout>
    </>
  )
}
