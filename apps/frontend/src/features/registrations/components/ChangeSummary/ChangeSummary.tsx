import { AffectedTermsTable } from "@/features/registrations/components/ChangeSummary/AffectedTermsTable"
import { ChangedValuesTable } from "@/features/registrations/components/ChangeSummary/ChangedValuesTable"
import {
  type AffectedTerm,
  type ChangedValue,
  type MoneyLine,
} from "@/features/registrations/components/ChangeSummary/lib/changeSummaryTypes"
import { MobileChangeBlocks } from "@/features/registrations/components/ChangeSummary/MobileChangeBlocks"
import { MoneyLinesTable } from "@/features/registrations/components/ChangeSummary/MoneyLinesTable"

export type ChangeSummaryProps = {
  values?: ChangedValue[]
  terms?: AffectedTerm[]
  money?: MoneyLine[]
  /** The level of its section headings below the dialog, page, or history entry. */
  headingLevel?: 2 | 3 | 4
  /** Reduced gaps when expanded inside the participant detail history. */
  compact?: boolean
  /** Show the history values as labelled blocks on phones while keeping desktop tables. */
  mobileBlocks?: boolean
}

// Original and proposed registration side by side: changed personal and contact
// values, the affected terms with their resulting participation, and the price
// of participation with the balance. Shared by the participant's review, the
// participant's request and the organizer's decision. Design only: every value
// is passed in, already formatted.
export function ChangeSummary({
  values = [],
  terms = [],
  money = [],
  headingLevel = 3,
  compact: isCompact = false,
  mobileBlocks: shouldRenderMobileBlocks = false,
}: ChangeSummaryProps) {
  return (
    <div className={isCompact ? "space-y-3" : "space-y-6"}>
      <div className={shouldRenderMobileBlocks ? "hidden space-y-3 sm:block" : undefined}>
        {values.length > 0 ? (
          <ChangedValuesTable
            values={values}
            headingLevel={headingLevel}
            isCompact={isCompact}
          />
        ) : null}
        {terms.length > 0 ? (
          <AffectedTermsTable
            terms={terms}
            headingLevel={headingLevel}
          />
        ) : null}
        {money.length > 0 ? (
          <MoneyLinesTable
            money={money}
            headingLevel={headingLevel}
          />
        ) : null}
      </div>

      {shouldRenderMobileBlocks ? (
        <MobileChangeBlocks
          values={values}
          terms={terms}
          money={money}
        />
      ) : null}
    </div>
  )
}
