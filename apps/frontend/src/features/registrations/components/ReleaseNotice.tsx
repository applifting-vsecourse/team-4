import { Notice } from "@/components/Notice"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel } from "@/components/ui/field"

/**
 * The move gives up a confirmed place for a term the organizer has not decided
 * yet; it needs the participant's explicit consent.
 */
export type ReleaseConsent = {
  /** The new terms, e.g. "Turnus 3". */
  targetTerm: string
  /** The confirmed terms the participant gives up, e.g. "Turnus 1, Turnus 2". */
  lostTerm: string
  /** Initial state of the consent checkbox. */
  isGiven?: boolean
}

export function ReleaseNotice({
  targetTerm,
  lostTerm,
  isGiven,
  onGivenChange,
}: ReleaseConsent & { onGivenChange: (isGiven: boolean) => void }) {
  return (
    <div className="space-y-3">
      <Notice
        tone="warning"
        title={`Přesunem přijdete o potvrzené místo v termínu ${lostTerm}. O účasti v termínu ${targetTerm} rozhodne organizátor.`}
      />
      <Field orientation="horizontal">
        <Checkbox
          id="release-consent"
          checked={isGiven}
          onCheckedChange={(checked) => onGivenChange(checked === true)}
        />
        <FieldLabel htmlFor="release-consent">
          Souhlasím, že přijdu o potvrzené místo v termínu {lostTerm}.
        </FieldLabel>
      </Field>
    </div>
  )
}
