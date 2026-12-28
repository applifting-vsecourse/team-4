import { Notice } from "@/components/Notice"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel } from "@/components/ui/field"

import { type ReleaseConsent } from "@/features/registrations/lib/changeReview"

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
