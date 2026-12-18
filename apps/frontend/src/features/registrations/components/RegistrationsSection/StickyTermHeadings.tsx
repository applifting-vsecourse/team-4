import { type Ref } from "react"

import { TermBandContent } from "@/features/registrations/components/RegistrationsSection/TermBandContent"
import { groupSummary, type RegistrationGroup } from "@/features/registrations/lib/registrationList"

type StickyTermHeadingsProps = {
  layersRef: Ref<HTMLDivElement>
  isVisible: boolean
  current?: RegistrationGroup
  next?: RegistrationGroup
  isFiltered: boolean
}

// The fixed copy of the table's column and term headings; `useStickyTermHeadings`
// positions it, and it stays hidden from assistive technology.
export function StickyTermHeadings({
  layersRef,
  isVisible,
  current,
  next,
  isFiltered,
}: StickyTermHeadingsProps) {
  return (
    <div
      ref={layersRef}
      aria-hidden="true"
      data-visible={isVisible}
      className="registrations-sticky-layers text-sm"
    >
      <div className="registrations-sticky-content">
        <div className="registrations-sticky-column-row">
          <div className="registrations-sticky-column">Účastník</div>
          <div className="registrations-sticky-column">Stav účasti</div>
          <div className="registrations-sticky-column">Stav platby</div>
          <div className="registrations-sticky-column text-right">Zbývá zaplatit</div>
          <div className="registrations-sticky-column" />
        </div>
        {current ? (
          <div className="registrations-sticky-term registrations-sticky-term-current">
            <TermBandContent
              term={current.term}
              summary={groupSummary(current.term, current.rows, isFiltered)}
            />
          </div>
        ) : null}
        {next ? (
          <div className="registrations-sticky-term registrations-sticky-term-next">
            <TermBandContent
              term={next.term}
              summary={groupSummary(next.term, next.rows, isFiltered)}
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}
