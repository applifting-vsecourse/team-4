import { useState } from "react"
import { toast } from "sonner"

import { FormError } from "@/components/FormError"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldError } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"

import { type RegistrationNeeds } from "@/features/registrations/api/registrationSchemas"
import {
  usePreviewChange,
  useSubmitChange,
} from "@/features/registrations/hooks/useRegistrationChange"
import { describeChangeError } from "@/features/registrations/lib/changeErrors"

const HEALTH_MAX = 2000

type HealthNoteCardProps = {
  registrationId: string
  needs: RegistrationNeeds
}

// Úprava přihlášky while a request waits (#561): the health note is the one
// thing still editable. It is saved at once, without the organizer's approval,
// and a cleared note leaves no copy in the history. The request keeps waiting.
export function HealthNoteCard({ registrationId, needs }: HealthNoteCardProps) {
  const target = { kind: "own", registrationId } as const
  const preview = usePreviewChange(target)
  const submit = useSubmitChange(target)
  const [health, setHealth] = useState(needs.health)
  const [error, setError] = useState<string | null>(null)
  const isSaving = preview.isPending || submit.isPending
  const isTooLong = health.length > HEALTH_MAX
  const isChanged = health.trim() !== needs.health

  const save = async () => {
    setError(null)
    const proposal = { moves: [], cancelledTermIds: [], needs: { ...needs, health } }
    try {
      const reviewed = await preview.mutateAsync(proposal)
      await submit.mutateAsync({
        ...proposal,
        expectedVersion: reviewed.version,
        expectsApproval: reviewed.requiresApproval,
      })
      toast.success(
        health.trim() ? "Zdravotní omezení jsou uložená." : "Zdravotní omezení jsou smazaná.",
      )
    } catch (failure) {
      const described = describeChangeError(failure)
      setError(
        described.kind === "stale"
          ? "Přihláška se mezitím změnila. Načtěte stránku znovu a zkuste to prosím ještě jednou."
          : described.kind === "message"
            ? described.message
            : "Zdravotní omezení se nepodařilo uložit. Zkuste to prosím znovu.",
      )
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Zdravotní omezení</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <Field data-invalid={isTooLong ? true : undefined}>
            <Textarea
              id="health-note"
              aria-label="Zdravotní omezení"
              aria-describedby="health-note-description"
              aria-invalid={isTooLong ? true : undefined}
              placeholder="Popište omezení, léky nebo důležité informace."
              rows={4}
              value={health}
              disabled={isSaving}
              onChange={(event) => setHealth(event.target.value)}
            />
            <FieldDescription id="health-note-description">
              Uloží se hned, bez schválení organizátora. Smazaný text nezůstane ani v historii změn.
            </FieldDescription>
            <FieldError>
              {isTooLong ? `Zdravotní omezení mohou mít nejvýše ${HEALTH_MAX} znaků.` : null}
            </FieldError>
          </Field>
          {error ? <FormError message={error} /> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              disabled={isSaving || !isChanged || isTooLong}
              onClick={() => void save()}
            >
              {health.trim() || !needs.health
                ? "Uložit zdravotní omezení"
                : "Smazat zdravotní omezení"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
