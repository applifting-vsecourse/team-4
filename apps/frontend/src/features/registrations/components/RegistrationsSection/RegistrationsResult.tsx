import { useState } from "react"
import { IconClipboardList, IconX, IconZoomCancel } from "@tabler/icons-react"

import { EmptyState } from "@/components/EmptyState"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"

import { RecordPaymentDialog } from "@/features/registrations/components/RecordPaymentDialog/RecordPaymentDialog"
import { RegistrationRow } from "@/features/registrations/components/RegistrationsSection/RegistrationRow"
import { StickyTermHeadings } from "@/features/registrations/components/RegistrationsSection/StickyTermHeadings"
import { TermBandContent } from "@/features/registrations/components/RegistrationsSection/TermBandContent"
import { useStickyTermHeadings } from "@/features/registrations/hooks/useStickyTermHeadings"
import { groupSummary, type RegistrationView } from "@/features/registrations/lib/registrationList"

type RegistrationsResultProps = {
  organizationId: string
  eventId: string
  total: number
  view: RegistrationView
  onClearFilters: () => void
}

export function RegistrationsResult({
  organizationId,
  eventId,
  total,
  view,
  onClearFilters,
}: RegistrationsResultProps) {
  // The last payment stays mounted after closing, so the dialog can animate out
  // and hand the focus back to the row's menu it came from.
  const [payment, setPayment] = useState<{ registrationId: string; trigger: HTMLElement | null }>()
  const [isPaying, setIsPaying] = useState(false)
  const { groups, isFiltered } = view
  const { tableRef, stickyLayersRef, isStickyVisible, stickyCurrent, stickyNext } =
    useStickyTermHeadings(groups)

  if (total === 0) {
    return (
      <EmptyState
        icon={IconClipboardList}
        title="Tato akce zatím nemá žádné přihlášky"
      />
    )
  }

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={IconZoomCancel}
        title="Žádná přihláška neodpovídá filtrům"
        action={
          <Button
            variant="outline"
            onClick={onClearFilters}
          >
            <IconX />
            Zrušit filtry
          </Button>
        }
      />
    )
  }

  return (
    <>
      <Table
        ref={tableRef}
        containerLabel="Tabulka přihlášek"
      >
        <TableHeader>
          <TableRow>
            <TableHead>Účastník</TableHead>
            <TableHead>Stav účasti</TableHead>
            <TableHead>Stav platby</TableHead>
            <TableHead className="text-right">Zbývá zaplatit</TableHead>
            <TableHead>
              <span className="sr-only">Akce</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        {groups.map(({ term, rows }) => (
          <TableBody
            key={term.id}
            aria-labelledby={`registration-term-${term.id}`}
          >
            <TableRow
              data-registration-term-row
              variant="termGroup"
            >
              <TableHead
                id={`registration-term-${term.id}`}
                colSpan={5}
                scope="rowgroup"
                variant="termBand"
              >
                <TermBandContent
                  term={term}
                  summary={groupSummary(term, rows, isFiltered)}
                />
              </TableHead>
            </TableRow>
            {rows.map(({ registration, status }) => (
              <RegistrationRow
                key={`${term.id}-${registration.id}`}
                link={{ organizationId, eventId, registrationId: registration.id }}
                registration={registration}
                status={status}
                onRecordPayment={(trigger) => {
                  setPayment({ registrationId: registration.id, trigger })
                  setIsPaying(true)
                }}
              />
            ))}
          </TableBody>
        ))}
      </Table>
      <StickyTermHeadings
        layersRef={stickyLayersRef}
        isVisible={isStickyVisible}
        current={stickyCurrent}
        next={stickyNext}
        isFiltered={isFiltered}
      />
      {payment ? (
        <RecordPaymentDialog
          key={payment.registrationId}
          organizationId={organizationId}
          eventId={eventId}
          registrationId={payment.registrationId}
          isOpen={isPaying}
          onOpenChange={setIsPaying}
          returnFocusTo={payment.trigger}
        />
      ) : null}
    </>
  )
}
