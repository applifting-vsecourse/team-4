import { LoadError } from "@/components/LoadError"
import { Notice } from "@/components/Notice"

import {
  type EvaluationConflict,
  type TermCapacity,
} from "@/features/accommodation/lib/evaluationTypes"
import { type EvaluationStatus } from "@/features/accommodation/lib/proposal"

type EvaluationStatusAlertProps = {
  status: EvaluationStatus
  conflict?: EvaluationConflict
  proposalIsCurrent?: boolean
  capacity: TermCapacity
}

export function EvaluationStatusAlert({
  status,
  conflict,
  proposalIsCurrent: isProposalCurrent,
  capacity,
}: EvaluationStatusAlertProps) {
  switch (status) {
    case "stale":
      return (
        <Notice
          tone="warning"
          title="Neaktuální návrh"
        >
          Podklady se od výpočtu změnily. Návrh nelze hromadně potvrdit, dokud se nepřepočítá.
        </Notice>
      )
    case "failed":
    case "timeout":
      return (
        <LoadError
          title={status === "failed" ? "Výpočet se nezdařil" : "Výpočet nedoběhl v časovém limitu"}
          description={
            capacity.proposal && isProposalCurrent === false
              ? "Zobrazený návrh je neaktuální."
              : undefined
          }
        />
      )
    case "running":
      return capacity.proposal && isProposalCurrent === false ? (
        <Notice
          tone="warning"
          title="Neaktuální návrh"
        >
          Podklady se od výpočtu změnily.
        </Notice>
      ) : null
    case "infeasible":
      return (
        <Notice
          tone="warning"
          title="Potvrzení účastníci se nevejdou do dostupných pokojů"
        >
          <p>{conflict?.constraint}</p>
          <p>Dotčení potvrzení: {conflict?.confirmed.join(", ")}</p>
        </Notice>
      )
    case "none":
      return (
        <Notice
          tone="info"
          title="Návrh zatím není vytvořen"
        >
          Návrh doporučí, koho přijmout podle kapacity a pravidel. Účast potvrdíte vy.
        </Notice>
      )
    default:
      return null
  }
}
